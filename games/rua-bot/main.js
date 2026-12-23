// Tiệm Rửa Bọt Biển – xịt rửa áp lực cho sạch bong từng món đồ; 20 việc, vòi & áp lực nâng cấp, xà phòng, chế độ thư giãn, đua 2 người.
import { Hub, T, app, snd, store, particles, rr, txt, pill, IC, star, clamp, lerp, easeOut, easeBack, coin, fmt } from './kit.js';
import { OBJECTS } from './objects.js';
import { GW, GH, CELL, TYPES, NOZ, SOAP, PRESS, PRESS_COST, JOBS, makeDirt, spray, progress, parFor, starsFor, payFor, rng } from './wash.js';
import { net2p } from './net2p.js';
// [w25] 🌐 Online: mỗi người một máy rửa cùng một món đồ (cùng hạt giống vết bẩn), cùng vòi rộng + áp lực chuẩn (công bằng).
// Mỗi máy tự rửa (xịt mượt, không trễ), gửi % sạch ~6 lần/giây; ai sạch 100% trước thắng (chủ phòng so thời điểm).
const NET = net2p({
  title: () => T('Tiệm Rửa Bọt Biển · Online', 'Sparkle Wash · Online'), rate: 6, chip: 'bl',
  onEnter() { duel = null; G = null; scene = 'title'; },
  onStart(g) { startDuel(g); },
  onResult(r) { netResult(r); },
  onExit() { duel = null; G = null; scene = 'title'; },
  decide: (a, b) => (!a ? 1 : !b ? 0 : Math.abs(a.t - b.t) < 0.01 ? -1 : a.t < b.t ? 0 : 1),
  early: () => true
});

const P = store('v1', { done: {}, coins: 0, noz: ['n15'], press: 0, tool: 'n15', earned: 0 });
const fx = particles();
const ART = 2;
let S, scene = 'title', page = 0, relax = false, shop = false, G = null, duel = null, res = null, scan = 0, hiss = 0, own = new Map();
const totalStars = () => Object.values(P.done).reduce((a, b) => a + b, 0);
const soapOpen = () => (P.done[5] || 0) > 0 || Object.keys(P.done).length >= 6;
const nm = (o) => (Hub.lang() === 'en' ? o.en : o.vi);

// ---------- bộ nhớ đệm hình vật ----------
const cache = {};
function objArt(k) {
  if (cache[k]) return cache[k]; const O = OBJECTS[k];
  const art = document.createElement('canvas'); art.width = 400 * ART; art.height = 300 * ART; const a = art.getContext('2d'); a.scale(ART, ART); O.parts.forEach((p) => { a.save(); p.d(a); a.restore(); });
  // viền tối nhẹ cho nét sắc
  const mask = new Uint8Array(GW * GH), m = document.createElement('canvas'); m.width = GW; m.height = GH; const mc = m.getContext('2d', { willReadFrequently: true });
  O.parts.forEach((p, i) => { mc.clearRect(0, 0, GW, GH); mc.save(); mc.scale(GW / 400, GH / 300); p.d(mc); mc.restore(); const d = mc.getImageData(0, 0, GW, GH).data; for (let j = 0; j < GW * GH; j++) if (d[j * 4 + 3] > 110) mask[j] = i + 1; });
  return (cache[k] = { art, mask });
}
let speck = null;
function speckle() {
  if (speck) return speck; speck = document.createElement('canvas'); speck.width = 400 * ART; speck.height = 300 * ART; const c = speck.getContext('2d'), r = rng(5);
  for (let i = 0; i < 9000; i++) { c.fillStyle = r() < 0.6 ? 'rgba(0,0,0,' + (0.15 + r() * 0.35) + ')' : 'rgba(255,240,210,' + (0.1 + r() * 0.2) + ')'; const s = 1 + r() * 3.5; c.beginPath(); c.arc(r() * speck.width, r() * speck.height, s, 0, 7); c.fill(); }
  for (let i = 0; i < 60; i++) { c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1 + r() * 2; c.beginPath(); const x = r() * speck.width, y = r() * speck.height; c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 80, y + r() * 60, x + (r() - 0.5) * 60, y + 30 + r() * 90); c.stroke(); }
  return speck;
}
// một "bàn rửa": vật + lớp bẩn + canvas
function makeWash(objK, job) {
  const { art, mask } = objArt(objK), D = makeDirt(mask, job);
  const small = document.createElement('canvas'); small.width = GW; small.height = GH; const big = document.createElement('canvas'); big.width = 400 * ART; big.height = 300 * ART;
  const w = { objK, O: OBJECTS[objK], art, mask, D, small, sc: small.getContext('2d'), img: null, big, bc: big.getContext('2d'), dirty: true, prog: progress(D, mask, OBJECTS[objK].parts.length), partDone: OBJECTS[objK].parts.map(() => false), time: 0, done: false, hasGrease: false, hasRust: false };
  w.img = w.sc.createImageData(GW, GH);
  for (let i = 0; i < mask.length; i++) if (mask[i]) { const t = TYPES[D.type[i]].id; if (t === 'grease') w.hasGrease = true; if (t === 'rust') w.hasRust = true; }
  w.partDone = w.prog.parts.map((p) => p > 0.985); return w;
}
function renderDirt(w) {
  if (!w.dirty) return; w.dirty = false; const d = w.img.data, D = w.D;
  for (let i = 0; i < GW * GH; i++) { const a = D.amt[i], o = i * 4; if (!w.mask[i] || a <= 0) { d[o + 3] = 0; continue; } const c = TYPES[D.type[i]].c, t = 0.82 + D.tone[i] * 0.3, s = D.soap[i];
    d[o] = lerp(c[0] * t, 250, s * 0.85); d[o + 1] = lerp(c[1] * t, 252, s * 0.85); d[o + 2] = lerp(c[2] * t, 255, s * 0.85); d[o + 3] = Math.min(255, (0.25 + 0.75 * Math.pow(a, 0.8)) * 225 + s * 60); }
  w.sc.putImageData(w.img, 0, 0); const b = w.bc; b.clearRect(0, 0, w.big.width, w.big.height); b.imageSmoothingEnabled = true; b.drawImage(w.small, 0, 0, w.big.width, w.big.height);
  b.globalCompositeOperation = 'source-atop'; b.globalAlpha = 0.55; b.drawImage(speckle(), 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'destination-in'; b.drawImage(w.art, 0, 0); b.globalCompositeOperation = 'source-over';
}

// ---------- vào việc ----------
function startJob(j, isRelax) {
  const job = isRelax ? Object.assign({}, JOBS[j], { seed: (Math.random() * 1e6) | 0 }) : JOBS[j];
  G = { j, relax: isRelax, w: makeWash(job.o, job), par: null, sprayP: null, soap: false, lastHiss: 0, endT: 0 }; G.par = parFor(G.w.D, G.w.mask);
  if (!P.noz.includes(P.tool)) P.tool = 'n15'; res = null; scan = 0; scene = 'play'; Hub.started();
  if (G.w.hasGrease && !soapOpen()) { /* không xảy ra theo thứ tự việc */ }
  if (G.w.hasGrease) Hub.toast(T('Có vết dầu mỡ – phun xà phòng trước rồi xịt nước!', 'Grease spots – foam them with soap first, then rinse!'), 2600);
  else if (G.w.hasRust) Hub.toast(T('Gỉ sét rất cứng – vòi xoáy và áp lực cao rửa nhanh hơn', 'Rust is tough – the turbo nozzle and high pressure help'), 2600);
}
function startDuel(net) {
  const pool = JOBS.map((j, i) => i).filter((i) => !('grease' in JOBS[i].mix) && !('rust' in JOBS[i].mix)), j = net ? pool[(net.seed >>> 0) % pool.length] : pool[Math.floor(Math.random() * pool.length)], job = Object.assign({}, JOBS[j], { seed: net ? ((net.seed >>> 3) % 1e6) : (Math.random() * 1e6) | 0 });
  duel = net ? { j, online: true, w: [makeWash(job.o, job)], sp: [null], t: 0, win: -1, cd: 3, fin: false } : { j, w: [makeWash(job.o, job), makeWash(job.o, job)], sp: [null, null], t: 0, win: -1, cd: 3 }; own.clear(); scene = 'duel'; G = null; res = null; Hub.started(); Hub.unlock('duel');
}
function tool() { return G && G.soap ? Object.assign({ soap: true }, SOAP) : NOZ.find((n) => n.id === P.tool) || NOZ[0]; }

// ---------- vùng vẽ ----------
function playArea() { const sa = Hub.safe, W = S.W, H = S.H, land = W > H; const top = 58 + sa.t, bot = land ? 16 + sa.b : 96 + sa.b, right = land ? 96 + sa.r : 12 + sa.r, left = 12 + sa.l;
  const aw = W - left - right, ah = H - top - bot, sc = Math.min(aw / 400, ah / 300); return { sc, ox: left + (aw - 400 * sc) / 2, oy: top + (ah - 300 * sc) / 2, land }; }
function duelArea(i) { const W = S.W, H = S.H, sa = Hub.safe, land = W > H; if (land) { const aw = W / 2 - 24, ah = H - 90 - sa.t - sa.b, sc = Math.min(aw / 400, ah / 300); const cx = i ? W * 0.75 : W * 0.25; return { sc, ox: cx - 200 * sc, oy: 70 + sa.t + (ah - 300 * sc) / 2 }; }
  const ah = (H - 80 - sa.t - sa.b) / 2 - 20, aw = W - 24, sc = Math.min(aw / 400, ah / 300), cy = i ? H - sa.b - 10 - ah / 2 : 70 + sa.t + ah / 2; return { sc, ox: W / 2 - 200 * sc, oy: cy - 150 * sc, rot: i ? 0 : cy }; }

function drawWash(ctx, w, A, sp, tl, showScan) {
  const { sc, ox, oy } = A;
  // bóng đổ & đế
  ctx.save(); ctx.fillStyle = 'rgba(0,40,60,.22)'; ctx.beginPath(); ctx.ellipse(ox + 200 * sc, oy + 292 * sc, 190 * sc, 14 * sc, 0, 0, 7); ctx.fill(); ctx.restore();
  ctx.drawImage(w.art, ox, oy, 400 * sc, 300 * sc); renderDirt(w); ctx.drawImage(w.big, ox, oy, 400 * sc, 300 * sc);
  if (showScan) { const a = 0.35 + 0.35 * Math.sin(S.t * 8); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#ff6a00'; for (let i = 0; i < GW * GH; i++) if (w.mask[i] && w.D.amt[i] > 0.04) { const x = i % GW, y = (i / GW) | 0; ctx.fillRect(ox + x * CELL * sc, oy + y * CELL * sc, CELL * sc + 0.5, CELL * sc + 0.5); } ctx.restore(); }
  if (w.done) { const k = clamp((S.t - w.doneT) / 1.2, 0, 1); if (k < 1) { ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, 400 * sc, 300 * sc); ctx.clip(); const x = ox + (k * 1.6 - 0.3) * 400 * sc; const g = ctx.createLinearGradient(x - 60 * sc, 0, x + 60 * sc, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.globalCompositeOperation = 'source-atop'; ctx.fillRect(ox, oy, 400 * sc, 300 * sc); ctx.restore(); } }
  // tia nước
  if (sp) { const X = ox + sp.x * sc, Y = oy + sp.y * sc, r = tl.r * sc; const gx = sp.gx, gy = sp.gy;
    ctx.save(); ctx.lineCap = 'round'; const wob = Math.sin(S.t * 50) * 1.5;
    if (tl.soap) { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 9; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -S.t * 200; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(X, Y); ctx.stroke(); ctx.setLineDash([]); }
    else { const g = ctx.createLinearGradient(gx, gy, X, Y); g.addColorStop(0, 'rgba(200,240,255,.95)'); g.addColorStop(1, 'rgba(160,220,255,.55)'); ctx.strokeStyle = g; ctx.lineWidth = tl.id === 'turbo' ? 7 : 5; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo((gx + X) / 2 + wob, (gy + Y) / 2 + wob, X, Y); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.6; ctx.stroke();
      // nón phun
      const ang = Math.atan2(Y - gy, X - gx), spread = tl.id === 'turbo' ? 0.25 + 0.1 * Math.sin(S.t * 40) : tl.r / 120; ctx.fillStyle = 'rgba(210,240,255,.3)'; ctx.beginPath(); const back = Math.min(80, Math.hypot(X - gx, Y - gy) * 0.4); ctx.moveTo(X - Math.cos(ang) * back, Y - Math.sin(ang) * back); ctx.lineTo(X + Math.cos(ang + Math.PI / 2) * r, Y + Math.sin(ang + Math.PI / 2) * r); ctx.lineTo(X - Math.cos(ang + Math.PI / 2) * r, Y - Math.sin(ang + Math.PI / 2) * r); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = tl.soap ? 'rgba(255,255,255,.8)' : 'rgba(120,210,255,.9)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    // súng
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(Math.atan2(Y - gy, X - gx)); ctx.fillStyle = '#2a3440'; rr(ctx, -70, -6, 70, 12, 5); ctx.fill(); ctx.fillStyle = tl.soap ? '#ff6fb5' : '#ffd166'; rr(ctx, -12, -8, 16, 16, 4); ctx.fill(); ctx.fillStyle = '#e23b54'; rr(ctx, -64, 2, 16, 26, 5); ctx.fill(); ctx.restore(); }
}
function scr(A, x, y) { const X = A.ox + x * A.sc, Y = A.oy + y * A.sc; return A.rot ? [S.W - X, 2 * A.rot - Y] : [X, Y]; }
function sprayStep(w, sp, tl, press, dt, A) {
  if (!sp || w.done) return 0; const got = spray(w.D, w.mask, sp.x, sp.y, tl, press, dt); w.dirty = true;
  const [X, Y] = scr(A, sp.x, sp.y);
  if (Math.random() < 0.7) fx.burst(X, Y, tl.soap ? ['#ffffff', '#ffe6f4', '#e6f6ff'] : ['#dff4ff', '#a8dcff', '#ffffff'], tl.soap ? 2 : 3, 140, { r: tl.soap ? 4 : 2.2, g: 300, life: 0.5 });
  if (got > 0.02 && Math.random() < 0.8) { const gx = clamp(Math.floor(sp.x / CELL), 0, GW - 1), gy = clamp(Math.floor(sp.y / CELL), 0, GH - 1), c = TYPES[w.D.type[gy * GW + gx]].c; fx.burst(X, Y, ['rgb(' + c.join(',') + ')'], 2, 220, { r: 2.6, g: 600, life: 0.6 }); }
  return got;
}
function updateProg(w, A, onPart) {
  const p = progress(w.D, w.mask, w.O.parts.length); w.prog = p;
  p.parts.forEach((v, i) => { if (!w.partDone[i] && v > 0.985) { w.partDone[i] = true; onPart && onPart(i); } });
  if (!w.done && p.all > 0.992 && p.parts.every((v) => v > 0.975)) { w.done = true; w.doneT = S.t; for (let i = 0; i < w.mask.length; i++) w.D.amt[i] = 0; w.dirty = true; return true; }
  return false;
}
function partChime(w, i, A) { snd.tone(1568, 0.25, { type: 'sine', vol: 0.14 }); snd.tone(2093, 0.35, { type: 'sine', vol: 0.1, at: 0.08 }); fx.text(...scr(A, 200, 20), '✓ ' + nm(w.O.parts[i]), '#ffffff', 18); }
function hissSound(dt, got, soapy) { hiss -= dt; if (hiss > 0 || !snd.on) return; hiss = 0.06; snd.noise(0.14, { vol: soapy ? 0.04 : 0.07, freq: soapy ? 900 : 2200 + Math.random() * 600, ftype: 'bandpass', q: 0.6, attack: 0.04 }); if (got > 0.05) snd.noise(0.1, { vol: Math.min(0.08, got * 0.2), freq: 500 + Math.random() * 300, ftype: 'bandpass', q: 1.2, attack: 0.02 }); }

// ---------- màn rửa ----------
function finishJob() {
  const w = G.w; snd.fanfare(); fx.burst(S.W / 2, S.H * 0.4, ['#ffffff', '#a8dcff', '#ffd166', '#7bd389'], 50, 420, { shape: 'rect', g: 300, life: 1.6 });
  if (G.relax) { res = { relax: true, t0: S.t, time: w.time }; Hub.unlock('first'); return; }
  const st = starsFor(w.time, G.par), prev = P.done[G.j] || 0, pay = payFor(G.j, st) + (prev ? 0 : 20); if (st > prev) P.done[G.j] = st; P.coins += pay; P.earned += pay; P.$save();
  res = { st, pay, time: w.time, t0: S.t, newSoap: G.j === 5 && !prev };
  Hub.unlock('first'); const n = Object.keys(P.done).length; if (n >= 10) Hub.unlock('ten'); if (n >= JOBS.length) Hub.unlock('all'); if (Object.values(P.done).filter((s) => s >= 3).length >= 10) Hub.unlock('gold10'); if (w.hasGrease) Hub.unlock('soap');
  Hub.saveScore(totalStars(), { mode: 'stars' });
}
function playScreen(ctx, W, H, dt) {
  bgYard(ctx, W, H); const A = playArea(), w = G.w, tl = tool(), sa = Hub.safe;
  if (G.sprayP) { G.sprayP.gx = A.land ? W - 60 - sa.r : W - 40 - sa.r; G.sprayP.gy = H - 20 - sa.b; }
  drawWash(ctx, w, A, G.sprayP && !w.done ? G.sprayP : null, tl, scan > 0);
  // HUD
  ctx.fillStyle = 'rgba(10,40,60,.78)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#0e3a52', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, nm(w.O) + (G.relax ? T(' · thư giãn', ' · relax') : ' · #' + (G.j + 1)), 62 + sa.l, 18 + sa.t, 15, '#fff', 'left', 900, W * 0.5);
  const pw = Math.min(220, W * 0.4); rr(ctx, 62 + sa.l, 32 + sa.t, pw, 10, 5); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fill(); rr(ctx, 62 + sa.l, 32 + sa.t, pw * w.prog.all, 10, 5); ctx.fillStyle = '#7be0ff'; ctx.fill(); txt(ctx, Math.floor(w.prog.all * 100) + '%', 70 + sa.l + pw, 37 + sa.t, 12, '#bfefff', 'left', 900);
  if (!G.relax) { const t = w.time, st = t <= G.par.p3 ? 3 : t <= G.par.p2 ? 2 : 1; txt(ctx, fmtT(t), W - 14 - sa.r, 18 + sa.t, 17, '#fff', 'right', 900); for (let k = 0; k < 3; k++) star(ctx, W - 64 - sa.r + k * 20, 38 + sa.t, 7, k < st ? '#ffd166' : 'rgba(255,255,255,.2)'); }
  // bộ phận
  const parts = w.O.parts; parts.forEach((p, i) => { const x = 12 + sa.l + i * 0, y = 62 + sa.t + i * 24; ctx.globalAlpha = 0.9; rr(ctx, x, y, 128, 20, 10); ctx.fillStyle = w.partDone[i] ? 'rgba(60,200,120,.85)' : 'rgba(10,40,60,.55)'; ctx.fill(); ctx.globalAlpha = 1; txt(ctx, (w.partDone[i] ? '✓ ' : '') + nm(p) + (w.partDone[i] ? '' : ' ' + Math.floor(w.prog.parts[i] * 100) + '%'), x + 8, y + 10.5, 11, '#fff', 'left', 800, 116); });
  // thanh công cụ
  const tools = NOZ.filter((n) => P.noz.includes(n.id)).map((n) => ({ id: n.id, n })); if (soapOpen()) tools.push({ id: 'soap' }); tools.push({ id: 'scan' });
  const bs = 58, gap = 8; tools.forEach((t, i) => { let x, y; if (A.land) { x = W - bs - 14 - sa.r; y = 60 + sa.t + i * (bs + gap); } else { const tw = tools.length * (bs + gap) - gap; x = W / 2 - tw / 2 + i * (bs + gap); y = H - bs - 18 - sa.b; }
    const sel = t.id === 'soap' ? G.soap : t.id === 'scan' ? scan > 0 : !G.soap && P.tool === t.id;
    if (S.button('t' + t.id, x, y, bs, bs, (c, X, Y, ww, hh, s) => { rr(c, X, Y, ww, hh, 16); c.fillStyle = sel ? '#ffd166' : s.hot ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.82)'; c.fill(); c.strokeStyle = sel ? '#e08a00' : 'rgba(0,0,0,.1)'; c.lineWidth = 2; c.stroke(); toolIcon(c, t, X + ww / 2, Y + hh / 2 - 5); txt(c, t.id === 'soap' ? T('Xà phòng', 'Soap') : t.id === 'scan' ? T('Soi bẩn', 'Scan') : t.n.id === 'turbo' ? T('Xoáy', 'Turbo') : t.n.id.slice(1) + '°', X + ww / 2, Y + hh - 10, 10, '#0e3a52', 'center', 800, ww - 4); }))
      { if (t.id === 'soap') G.soap = !G.soap; else if (t.id === 'scan') scan = 3; else { P.tool = t.id; G.soap = false; P.$save(); } } });
  if (res) resultPanel(ctx, W, H);
}
function toolIcon(c, t, x, y) {
  if (t.id === 'soap') { c.fillStyle = '#ff6fb5'; rr(c, x - 9, y - 6, 18, 18, 5); c.fill(); c.fillStyle = '#fff'; c.strokeStyle = '#9ad'; c.lineWidth = 1; for (const [dx, dy, r] of [[-6, -10, 5], [4, -13, 4], [9, -6, 3]]) { c.beginPath(); c.arc(x + dx, y + dy, r, 0, 7); c.fill(); c.stroke(); } return; }
  if (t.id === 'scan') { c.strokeStyle = '#0e3a52'; c.lineWidth = 3; c.beginPath(); c.arc(x - 2, y - 3, 9, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x + 5, y + 4); c.lineTo(x + 11, y + 10); c.stroke(); c.fillStyle = '#ff6a00'; c.beginPath(); c.arc(x - 2, y - 3, 4, 0, 7); c.fill(); return; }
  const n = t.n, spread = n.id === 'turbo' ? 0.5 : n.r / 70; c.fillStyle = '#7bc8ff'; c.beginPath(); c.moveTo(x - 10, y + 6); c.lineTo(x + 12, y + 6 - spread * 16); c.lineTo(x + 12, y + 6 + spread * 4); c.closePath(); c.fill(); c.fillStyle = n.id === 'turbo' ? '#e23b54' : '#2a3440'; rr(c, x - 14, y + 1, 8, 10, 3); c.fill();
}
const fmtT = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function resultPanel(ctx, W, H) {
  ctx.fillStyle = 'rgba(0,20,40,.45)'; ctx.fillRect(0, 0, W, H);
  S.fit(340, 300, (c, w, h) => {
    rr(c, 0, 0, w, h, 26); c.fillStyle = '#f4fbff'; c.fill(); c.strokeStyle = '#7be0ff'; c.lineWidth = 3; c.stroke();
    txt(c, T('Sạch bong!', 'Spotless!'), w / 2, 36, 26, '#0e5a7a', 'center', 900); txt(c, nm(G.w.O) + ' · ' + fmtT(res.time), w / 2, 66, 14, '#3a7a9a', 'center', 800);
    if (!res.relax) { const at = S.t - res.t0; for (let k = 0; k < 3; k++) star(c, w / 2 - 54 + k * 54, 112, 22 * (k < res.st ? Math.max(0.05, easeBack(clamp(at * 2 - k * 0.35, 0, 1))) : 1), k < res.st ? '#ffc21a' : 'rgba(14,58,82,.12)');
      txt(c, T('3★ dưới ', '3★ under ') + fmtT(G.par.p3) + ' · 2★ ' + T('dưới ', 'under ') + fmtT(G.par.p2), w / 2, 150, 12, '#5a8aa0', 'center', 700); coin(c, w / 2 - 34, 178, 11); txt(c, '+' + res.pay, w / 2 - 18, 179, 18, '#c98a00', 'left', 900);
      if (res.newSoap) txt(c, T('Mở khóa: Xà phòng tẩy dầu mỡ!', 'Unlocked: degreasing soap!'), w / 2, 206, 13, '#c0306a', 'center', 900); }
    else txt(c, T('Thật thư giãn~', 'So relaxing~'), w / 2, 120, 16, '#3a7a9a', 'center', 800);
    const bw = (w - 44) / 2;
    if (S.button('rAgain', 16, h - 66, bw, 48, pill(T('Rửa lại', 'Again'), { color: '#4d9fd6', icon: IC.redo, size: 14 }))) startJob(G.j, G.relax);
    const nx = !G.relax && G.j + 1 < JOBS.length ? G.j + 1 : -1;
    if (S.button('rNext', 28 + bw, h - 66, bw, 48, pill(nx >= 0 ? T('Việc tiếp', 'Next job') : T('Danh sách', 'Jobs'), { color: '#3fa66a', icon: IC.play, size: 14 }))) { if (nx >= 0) startJob(nx, false); else { scene = 'jobs'; G = null; } }
  });
}
function bgYard(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#bfe8f6'); g.addColorStop(0.62, '#e6f6fb'); g.addColorStop(0.62, '#cfd8de'); g.addColorStop(1, '#aab8c2'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; for (let x = -H; x < W; x += 70) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H * 0.38 * 0.6, H * 0.62); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 6; i++) { const x = ((i * 233 + S.t * 8) % (W + 200)) - 100, y = 60 + (i * 47) % (H * 0.3); ctx.beginPath(); ctx.ellipse(x, y, 50, 14, 0, 0, 7); ctx.ellipse(x + 30, y - 8, 30, 12, 0, 0, 7); ctx.fill(); }
}
// ---------- đua 2 người ----------
function duelScreen(ctx, W, H, dt) {
  if (duel.online) return netScreen(ctx, W, H);
  bgYard(ctx, W, H); const sa = Hub.safe, tl = NOZ[1];
  for (let i = 0; i < 2; i++) { const A = duelArea(i), w = duel.w[i], sp = duel.sp[i]; if (sp) { sp.gx = A.ox + (i ? 380 : 20) * A.sc; sp.gy = A.oy + 300 * A.sc + 10; }
    ctx.save(); if (!(W > H) && i === 0) { ctx.translate(W / 2, A.oy + 150 * A.sc); ctx.rotate(Math.PI); ctx.translate(-W / 2, -(A.oy + 150 * A.sc)); } drawWash(ctx, w, A, sp && !w.done && duel.cd <= 0 ? sp : null, tl, false);
    const col = i ? '#ff6fb5' : '#4d9fd6', bx = A.ox, by = A.oy - 24; rr(ctx, bx, by, 400 * A.sc, 14, 7); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fill(); rr(ctx, bx, by, 400 * A.sc * w.prog.all, 14, 7); ctx.fillStyle = col; ctx.fill(); txt(ctx, (i ? T('Người 2', 'Player 2') : T('Người 1', 'Player 1')) + ' · ' + Math.floor(w.prog.all * 100) + '%', bx + 6, by - 10, 13, col, 'left', 900);
    ctx.restore(); }
  if (W > H) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(W / 2 - 1, 60, 2, H - 60); } else { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(0, H / 2 + sa.t / 2 + 6, W, 2); }
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#0e3a52', icon: IC.back, r: 22 }))) back();
  if (duel.cd > 0) txt(ctx, String(Math.ceil(duel.cd)), W / 2, H / 2, 90, '#ffffff', 'center', 900);
  if (duel.win >= 0) { ctx.fillStyle = 'rgba(0,20,40,.5)'; ctx.fillRect(0, 0, W, H); S.fit(320, 200, (c, w, h) => { rr(c, 0, 0, w, h, 24); c.fillStyle = '#f4fbff'; c.fill(); txt(c, (duel.win ? T('Người 2', 'Player 2') : T('Người 1', 'Player 1')) + T(' thắng!', ' wins!'), w / 2, 50, 26, duel.win ? '#c0306a' : '#1a6a9a', 'center', 900); txt(c, fmtT(duel.t), w / 2, 86, 15, '#3a7a9a', 'center', 800);
    const bw = (w - 44) / 2; if (S.button('dAgain', 16, h - 66, bw, 48, pill(T('Đấu lại', 'Rematch'), { color: '#4d9fd6', icon: IC.redo, size: 14 }))) startDuel(); if (S.button('dExit', 28 + bw, h - 66, bw, 48, pill(T('Thoát', 'Exit'), { color: '#888', size: 14 }))) back(); }); }
}
function duelUpdate(dt) {
  if (duel.win >= 0) return; if (duel.cd > 0) { const p = Math.ceil(duel.cd); duel.cd -= dt; if (Math.ceil(duel.cd) !== p) snd.tone(duel.cd <= 0 ? 1320 : 660, 0.2, { type: 'triangle', vol: 0.15 }); return; }
  duel.t += dt; let got = 0;
  if (duel.online) { const A = playArea(), w = duel.w[0], sp = duel.sp[0]; if (!duel.fin) { if (sp) got += sprayStep(w, sp, NOZ[1], 1.25, dt, A); if (updateProg(w, A, (k) => partChime(w, k, A))) { duel.fin = true; snd.fanfare(); NET.state({ p: 1 }, true); NET.fin({ t: +duel.t.toFixed(3) }); } else NET.state({ p: +w.prog.all.toFixed(3) }); }
    if (sp && !duel.fin) hissSound(dt, got, false); return; }
  for (let i = 0; i < 2; i++) { const A = duelArea(i), w = duel.w[i], sp = duel.sp[i]; if (sp) got += sprayStep(w, sp, NOZ[1], 1.25, dt, A);
    if (updateProg(w, A, (k) => partChime(w, k, A))) { duel.win = i; snd.fanfare(); } }
  if (duel.sp[0] || duel.sp[1]) hissSound(dt, got, false);
}
// ---------- danh sách việc & cửa hàng ----------
function thumb(c, k, x, y, w, h) { const a = objArt(k).art, s = Math.min(w / 400, h / 300); c.drawImage(a, x + (w - 400 * s) / 2, y + (h - 300 * s) / 2, 400 * s, 300 * s); }
function jobsScreen(ctx, W, H) {
  bgYard(ctx, W, H); const sa = Hub.safe; ctx.fillStyle = 'rgba(10,40,60,.78)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#0e3a52', icon: IC.back, r: 22, flat: true }))) back();
  txt(ctx, relax ? T('Rửa thư giãn', 'Relax wash') : T('Việc hôm nay', 'Jobs'), 62 + sa.l, 26 + sa.t, 17, '#fff', 'left', 900); coin(ctx, W - 110 - sa.r, 26 + sa.t, 10); txt(ctx, fmt(P.coins) + ' · ★' + totalStars(), W - 96 - sa.r, 27 + sa.t, 14, '#ffd166', 'left', 900);
  const land = W > H, cols = land ? 5 : 2, rows = land ? 2 : 5, per = cols * rows, pages = Math.ceil(JOBS.length / per); page = clamp(page, 0, pages - 1);
  const top = 62 + sa.t, bot = 70 + sa.b, gw = Math.min(W - sa.l - sa.r - 20, land ? 980 : 520), cw = gw / cols, chh = Math.min((H - top - bot) / rows, land ? 220 : 150), gx = W / 2 - gw / 2;
  for (let n = 0; n < per; n++) { const j = page * per + n; if (j >= JOBS.length) break; const J = JOBS[j], O = OBJECTS[J.o], st = P.done[j] || 0, open = relax ? st > 0 : j === 0 || P.done[j - 1] || st, x = gx + (n % cols) * cw, y = top + Math.floor(n / cols) * chh;
    if (S.button('j' + j, x + 5, y + 5, cw - 10, chh - 10, (c, X, Y, w, h, s) => { c.globalAlpha = open ? 1 : 0.5; rr(c, X, Y, w, h, 18); c.fillStyle = s.hot ? '#ffffff' : 'rgba(255,255,255,.86)'; c.fill(); thumb(c, J.o, X + 8, Y + 24, w - 16, h - 52);
      txt(c, '#' + (j + 1) + ' ' + nm(O), X + 10, Y + 14, 12, '#0e3a52', 'left', 900, w - 20); let k = 0; for (const id in J.mix) { const T0 = TYPES.find((t) => t.id === id); c.fillStyle = 'rgb(' + T0.c.join(',') + ')'; c.beginPath(); c.arc(X + 16 + k * 16, Y + h - 14, 6, 0, 7); c.fill(); k++; }
      for (let q = 0; q < 3; q++) star(c, X + w - 50 + q * 17, Y + h - 14, 6.5, q < st ? '#ffc21a' : 'rgba(14,58,82,.15)'); if (!open) IC.lock(c, X + w / 2, Y + h / 2, 14, '#0e3a52'); c.globalAlpha = 1; })) { if (open) startJob(j, relax); else { snd.bad(); Hub.toast(relax ? T('Hoàn thành việc này trước để rửa thư giãn', 'Finish this job first to relax-wash it') : T('Làm việc trước đã', 'Finish the previous job first')); } } }
  const by = H - 60 - sa.b, bw = Math.min(150, (W - 40) / 4 - 8);
  if (S.button('pg', W / 2 - bw * 2 - 12, by, bw, 48, pill(T('Trang ', 'Page ') + (page + 1) + '/' + pages, { color: '#4d9fd6', size: 13 }))) page = (page + 1) % pages;
  if (S.button('shop', W / 2 - bw - 4, by, bw, 48, pill(T('Cửa hàng', 'Shop'), { color: '#f0a33c', icon: IC.cart, size: 13 }))) shop = true;
  if (S.button('rlx', W / 2 + 4, by, bw, 48, pill(relax ? T('Việc làm', 'Jobs') : T('Thư giãn', 'Relax'), { color: '#3fa66a', size: 13 }))) relax = !relax;
  if (S.button('duel', W / 2 + bw + 12, by, bw, 48, pill(T('Đua 2 người', '2P race'), { color: '#ff6fb5', size: 13 }))) startDuel();
  if (shop) shopPanel(ctx, W, H);
}
function shopPanel(ctx, W, H) {
  ctx.fillStyle = 'rgba(0,20,40,.5)'; ctx.fillRect(0, 0, W, H);
  S.fit(360, 470, (c, w, h) => {
    rr(c, 0, 0, w, h, 24); c.fillStyle = '#f4fbff'; c.fill(); c.strokeStyle = '#f0a33c'; c.lineWidth = 3; c.stroke(); txt(c, T('Cửa hàng dụng cụ', 'Tool shop'), w / 2, 30, 20, '#0e3a52', 'center', 900);
    if (S.button('sx', w - 52, 8, 44, 44, pill('', { color: '#e23b54', icon: IC.x, r: 22 }))) shop = false;
    coin(c, w / 2 - 30, 58, 10); txt(c, fmt(P.coins), w / 2 - 14, 59, 15, '#c98a00', 'left', 900);
    const rows = NOZ.slice(1).map((n) => ({ id: n.id, name: T(n.vi, n.en), d: n.id === 'turbo' ? T('Tia xoáy cực mạnh, phá gỉ sét ×2.5', 'Spinning jet, blasts rust ×2.5') : T('Tia rộng hơn, rửa vùng lớn', 'Wider spray for big areas'), cost: n.cost, own: P.noz.includes(n.id), buy: () => { P.noz.push(n.id); P.tool = n.id; if (n.id === 'turbo') Hub.unlock('turbo'); } }));
    rows.push({ id: 'press', name: T('Máy nén ', 'Pump ') + (P.press + 1) + '/' + PRESS.length, d: T('Áp lực ×', 'Pressure ×') + PRESS[P.press] + (P.press < PRESS_COST.length ? ' → ×' + PRESS[P.press + 1] : ''), cost: PRESS_COST[P.press], own: P.press >= PRESS_COST.length, buy: () => { P.press++; if (P.press >= PRESS_COST.length) Hub.unlock('maxpress'); } });
    rows.forEach((r, i) => { const y = 84 + i * 70; rr(c, 12, y, w - 24, 62, 14); c.fillStyle = 'rgba(77,159,214,.1)'; c.fill(); txt(c, r.name, 24, y + 20, 15, '#0e3a52', 'left', 900, w - 150); txt(c, r.d, 24, y + 42, 11, '#5a8aa0', 'left', 700, w - 150);
      if (S.button('b' + r.id, w - 116, y + 12, 96, 38, pill(r.own ? '✓' : String(r.cost), { color: r.own ? '#9be3b0' : P.coins >= r.cost ? '#f0a33c' : '#c0ccd4', ink: r.own ? '#2f6a4a' : '#fff', icon: r.own ? null : IC.coin, size: 14, r: 14 }), { disabled: r.own })) { if (P.coins >= r.cost) { P.coins -= r.cost; r.buy(); P.$save(); snd.coin(); } else { snd.bad(); Hub.toast(T('Chưa đủ xu', 'Not enough coins')); } } });
    txt(c, soapOpen() ? T('Xà phòng: đã mở', 'Soap: unlocked') : T('Xà phòng mở sau việc #6', 'Soap unlocks after job #6'), w / 2, h - 22, 12, '#5a8aa0', 'center', 700);
  });
}
function titleScreen(ctx, W, H) {
  bgYard(ctx, W, H); const sa = Hub.safe, land = W > H * 1.1;
  if (!G || G.title !== true) { const job = { o: 3, mix: { mud: 1, dust: 0.5 }, seed: 77 }; G = { title: true, w: makeWash(3, job), sp: null }; }
  const w = G.w, A = land ? { sc: Math.min(W * 0.5 / 400, (H - 80) / 300), ox: 0, oy: 0 } : { sc: Math.min((W - 20) / 400, H * 0.34 / 300), ox: 0, oy: 0 }; A.ox = (land ? W * 0.28 : W / 2) - 200 * A.sc; A.oy = (land ? H * 0.52 : H * 0.38) - 150 * A.sc;
  // tia tự rửa theo hình sin
  const sx = 200 + Math.sin(S.t * 0.9) * 170, sy = 160 + Math.sin(S.t * 2.3) * 90, sp = { x: sx, y: sy, gx: A.ox + 400 * A.sc, gy: A.oy + 330 * A.sc }; sprayStep(w, sp, NOZ[1], 0.5, 1 / 60, A); if (Math.random() < 0.02) { updateProg(w, A); if (w.prog.all > 0.97) G = null; }
  drawWash(ctx, w, A, sp, NOZ[1], false);
  const cx = land ? W * 0.75 : W / 2; ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 14; txt(ctx, T('Tiệm Rửa Bọt Biển', 'Sparkle Wash'), cx, (land ? H * 0.2 : 52) + sa.t, Math.min(38, (land ? W * 0.45 : W) * 0.09), '#0e5a7a', 'center', 900); ctx.restore();
  txt(ctx, T('Xịt sạch bong – thư giãn cực đã', 'Blast it clean – so satisfying'), cx, (land ? H * 0.2 + 32 : 86) + sa.t, 14, '#3a7a9a', 'center', 700, W - 30);
  const bw = Math.min(280, (land ? W * 0.4 : W) - 48), bx = cx - bw / 2; let y = land ? H * 0.36 : H * 0.62;
  if (S.button('play', bx, y, bw, 58, pill(T('Nhận việc', 'Take jobs'), { color: '#1a8ac0', size: 19, icon: IC.play }))) { relax = false; scene = 'jobs'; G = null; }
  y += 68; if (S.button('relax', bx, y, bw, 50, pill(T('Rửa thư giãn', 'Relax wash'), { color: '#3fa66a', size: 16 }))) { relax = true; scene = 'jobs'; G = null; }
  y += 60; if (NET.supported) { const hw = (bw - 10) / 2; if (S.button('duelT', bx, y, hw, 50, pill(T('2 người', '2 players'), { color: '#ff6fb5', size: 15 }))) { G = null; startDuel(); } if (S.button('online', bx + hw + 10, y, hw, 50, pill('🌐 Online', { color: '#3d6fd6', size: 15 }))) netOpen(); }
  else if (S.button('duelT', bx, y, bw, 50, pill(T('Đua 2 người', '2-player race'), { color: '#ff6fb5', size: 16 }))) { G = null; startDuel(); }
  y += 62; coin(ctx, cx - 56, y, 10); txt(ctx, fmt(P.coins) + ' · ★ ' + totalStars() + '/' + JOBS.length * 3, cx - 40, y + 1, 14, '#0e3a52', 'left', 800);
}
function back() { if (scene === 'duel' && duel && duel.online) { NET.leave(true); duel = null; scene = 'title'; G = null; return; } G = scene === 'play' ? null : G; res = null; shop = false; if (scene === 'play') scene = 'jobs'; else { scene = 'title'; G = null; duel = null; } }

// ---------- nhập liệu ----------
const OFF = () => (Hub.isTouch ? 56 : 0);
function toDesign(A, x, y) { return { x: (x - A.ox) / A.sc, y: (y - OFF() - A.oy) / A.sc }; }
S = app({
  update(dt) { fx.update(dt); scan = Math.max(0, scan - dt);
    if (scene === 'play' && G && !res) { const w = G.w, A = playArea(); if (!w.done) w.time += dt; const tl = tool(); const got = G.sprayP ? sprayStep(w, G.sprayP, tl, PRESS[P.press], dt, A) : 0; if (G.sprayP && !w.done) hissSound(dt, got, tl.soap);
      if (updateProg(w, A, (i) => partChime(w, i, A))) setTimeout(() => { if (G && G.w === w) finishJob(); }, 700); }
    if (scene === 'duel' && duel) duelUpdate(dt); },
  render(ctx, W, H) { if (scene === 'title') titleScreen(ctx, W, H); else if (scene === 'jobs') jobsScreen(ctx, W, H); else if (scene === 'play' && G) playScreen(ctx, W, H); else if (scene === 'duel' && duel) duelScreen(ctx, W, H); fx.draw(ctx);
    if ((scene === 'play' && G && G.sprayP) || scene === 'duel') { /* */ } },
  down(x, y, e) {
    if (scene === 'play' && G && !res) { const d = toDesign(playArea(), x, y); G.sprayP = { x: d.x, y: d.y, gx: 0, gy: 0 }; }
    if (scene === 'duel' && duel) { const land = S.W > S.H, i = duel.online ? 0 : land ? (x > S.W / 2 ? 1 : 0) : (y > S.H / 2 ? 1 : 0); own.set(e.pointerId, i); duelPt(i, x, y); }
  },
  move(x, y, held, e) {
    if (scene === 'play' && G && G.sprayP && held) { const d = toDesign(playArea(), x, y); G.sprayP.x = d.x; G.sprayP.y = d.y; }
    if (scene === 'duel' && duel && own.has(e.pointerId)) duelPt(own.get(e.pointerId), x, y);
  },
  up(x, y, e) { if (scene === 'play' && G) G.sprayP = null; if (scene === 'duel' && duel && own.has(e.pointerId)) { duel.sp[own.get(e.pointerId)] = null; own.delete(e.pointerId); } },
  key(code) {
    if (code === 'Escape') { if (shop) shop = false; else back(); return; }
    if (scene === 'title' && code === 'Enter') S.press('play');
    if (scene === 'play' && G) { const owned = NOZ.filter((n) => P.noz.includes(n.id)); const m = /^Digit([1-4])$/.exec(code); if (m && owned[+m[1] - 1]) { P.tool = owned[+m[1] - 1].id; G.soap = false; } if (code === 'KeyS' && soapOpen()) G.soap = !G.soap; if (code === 'KeyQ') scan = 3; if (res && code === 'Enter') S.press('rNext'); }
  }
});
function duelPt(i, x, y) { const A = duel.online ? playArea() : duelArea(i); let px = x, py = y - OFF(); if (!(S.W > S.H) && i === 0 && !duel.online) { const cy = A.oy + 150 * A.sc; px = S.W - x; py = 2 * cy - (y + OFF()); } duel.sp[i] = Object.assign(duel.sp[i] || {}, { x: (px - A.ox) / A.sc, y: (py - A.oy) / A.sc }); }
Hub.onBack(() => { if (scene !== 'title') { back(); return true; } });
Hub.on('restart', () => { if (scene === 'play' && G && !G.title) startJob(G.j, G.relax); else if (scene === 'duel' && duel && duel.online) { if (duel.win >= 0 || duel.res) netAgain(); else Hub.toast(T('Đang đua online – không chơi lại giữa chừng được', 'Online race in progress'), 1500); } else if (scene === 'duel') startDuel(); });
// ---------- [w25] Online ----------
function netOpen() { if (NET.active) NET.ready(); else NET.open(); }
function netAgain() { if (NET.active) { duel = null; scene = 'title'; NET.ready(); } else { duel = null; scene = 'title'; netOpen(); } }
function netResult(r) { if (!duel || !duel.online) return; duel.res = r; duel.win = r.win ? 0 : 1; if (r.win) snd.fanfare(); else snd.bad && snd.bad(); }
function netScreen(ctx, W, H) {
  bgYard(ctx, W, H); const sa = Hub.safe, A = playArea(), w = duel.w[0], sp = duel.sp[0], s = NET.peer.last, R0 = duel.res;
  if (sp) { sp.gx = A.ox + 380 * A.sc; sp.gy = A.oy + 300 * A.sc + 10; }
  drawWash(ctx, w, A, sp && !duel.fin && duel.cd <= 0 ? sp : null, NOZ[1], false);
  // thanh tiến độ hai người
  const bw = Math.min(W - 140 - sa.l - sa.r, 520), bx = W / 2 - bw / 2;
  const bar = (y, k, col, lab) => { rr(ctx, bx, y, bw, 12, 6); ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fill(); rr(ctx, bx, y, Math.max(12, bw * k), 12, 6); ctx.fillStyle = col; ctx.fill(); txt(ctx, lab + ' · ' + Math.floor(k * 100) + '%', bx + 4, y - 7, 12, col, 'left', 900, bw); };
  bar(20 + sa.t, w.prog.all, '#1a8ac0', T('Bạn', 'You'));
  bar(46 + sa.t, s ? s.p : 0, '#d0408a', NET.foeName);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#0e3a52', icon: IC.back, r: 22 }))) back();
  if (duel.cd > 0) txt(ctx, String(Math.ceil(duel.cd)), W / 2, H / 2, 90, '#ffffff', 'center', 900);
  else if (duel.fin && !R0) txt(ctx, T('Sạch bong! Chờ kết quả…', 'Spotless! Waiting…'), W / 2, H / 2, 24, '#0e5a7a', 'center', 900);
  if (R0) { ctx.fillStyle = 'rgba(0,20,40,.5)'; ctx.fillRect(0, 0, W, H); S.fit(320, 210, (c, ww, hh) => { rr(c, 0, 0, ww, hh, 24); c.fillStyle = '#f4fbff'; c.fill();
    txt(c, R0.forfeit ? T('Đối thủ bỏ cuộc!', 'Rival left!') : R0.win ? T('Bạn thắng!', 'You win!') : R0.tie ? T('Hoà!', 'Draw!') : T('Bạn thua!', 'You lose!'), ww / 2, 46, 26, R0.win ? '#1a6a9a' : '#c0306a', 'center', 900);
    txt(c, (R0.mine ? fmtT(R0.mine.t) : Math.floor(w.prog.all * 100) + '%') + '  –  ' + (R0.theirs ? fmtT(R0.theirs.t) : Math.floor((s ? s.p : 0) * 100) + '%'), ww / 2, 82, 15, '#3a7a9a', 'center', 800);
    txt(c, T('Tỉ số ', 'Tally ') + R0.wins[0] + ' – ' + R0.wins[1], ww / 2, 106, 13, '#5a8aa0', 'center', 800);
    const b2 = (ww - 44) / 2; if (S.button('dAgain', 16, hh - 66, b2, 48, pill(NET.active ? T('Đấu lại', 'Rematch') : T('Phòng mới', 'New room'), { color: '#4d9fd6', icon: IC.redo, size: 14 }))) netAgain(); if (S.button('dExit', 28 + b2, hh - 66, b2, 48, pill(NET.active ? T('Rời phòng', 'Leave') : T('Thoát', 'Exit'), { color: '#888', size: 14 }))) back(); }); }
}
window.__t = { get scene() { return scene; }, get G() { return G; }, get duel() { return duel; }, net: NET, netAgain, cleanDuel: () => { const w = duel.w[0]; for (let i = 0; i < w.mask.length; i++) w.D.amt[i] = 0; w.dirty = true; duel.sp[0] = { x: 200, y: 150 }; }, P, startJob, startDuel, setScene: (s) => { scene = s; G = null; }, cleanAll: (k = 1) => { const w = G.w; for (let i = 0; i < w.mask.length; i++) if (Math.random() < k) w.D.amt[i] = 0; w.dirty = true; }, sprayAt: (x, y) => { G.sprayP = { x, y, gx: 0, gy: 0 }; }, stop: () => { G.sprayP = null; }, finishJob, setShop: (v) => (shop = v) };
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
