// Hồ Câu Bình Yên – câu cá thư giãn, treo máy được: thả câu, giật cần, giữ cá trong vùng xanh để kéo lên.
import {
  VERSION, RAR, AREAS, ALL_FISH, UPG, rodName, upgCost, biteTime, rareBonus, zoneSize, reelSpeed, valueMult, catInterval, CAT_VALUE,
  collectionBonus, DAY_LEN, isNight, rollFish, rollWeight, priceOf, fishSpeed, avgCatch, canBuyArea, catIncomePerSec, offlineGain, newState, record, OFFLINE_MAX
} from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const W = 360, H = 220, WATER = 118, ROD_TIP = { x: 132, y: 58 };
const rnd = Math.random;
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
const view = Hub.fitCanvas($('cv'), W, H);

function load() {
  const raw = Hub.get('save', null), b = newState();
  if (!raw || raw.v !== VERSION) return b;
  const st = Object.assign(b, raw); st.up = Object.assign(newState().up, raw.up || {}); return st;
}
let st = load();
function save() { st.seen = Date.now(); Hub.set('save', st); }

const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
function fmt(n) { n = Math.round(n); if (n < 1000) return String(n); let i = 0; while (n >= 1000 && i < SUF.length - 1) { n /= 1000; i++; } return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)).replace(/\.?0+$/, '') + SUF[i]; }
const kgTxt = (kg) => (kg < 1 ? Math.round(kg * 1000) + ' g' : (Math.round(kg * 10) / 10) + ' kg');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let toastTimes = [];
function note(html, ms) { const now = Date.now(); toastTimes = toastTimes.filter((t) => now - t < 2500); if (toastTimes.length >= 2) return; toastTimes.push(now); Hub.toast(html, ms); }

// ---------- Trạng thái câu ----------
let mode = 'idle', modeT = 0, biteAt = 0, fish = null, kg = 0, holding = false, tg = 0;
let zone = { y: 0.2, v: 0 }, fishY = 0.5, fishT = 0.5, fishRe = 0, prog = 0.3, catchCard = null, bob = { x: 250, y: WATER + 8 };
let rain = false, rainT = 90 + rnd() * 120, pops = [], catT = [];
const night = () => isNight(st.clock);

function cast() {
  if (mode !== 'idle') return;
  mode = 'cast'; modeT = 0; bob.x = 210 + rnd() * 100;
  Hub.sound.tone(500, 0.12, 'triangle', 0.08);
}
function hook() {
  if (mode === 'wait') { mode = 'idle'; modeT = 0; note(T('Giật sớm quá, cá chưa cắn!', 'Too early – nothing bit yet!')); return; }
  if (mode !== 'bite') return;
  fish = rollFish(rnd, st.area, st.up.bait, night(), rain); kg = rollWeight(rnd, fish, st.up.rod);
  mode = 'reel'; modeT = 0; prog = 0.3; zone = { y: 0.1, v: 0 }; fishY = 0.4; fishT = 0.6; fishRe = 0;
  Hub.sound.play('flag');
}
function caught() {
  const price = Math.round(priceOf(fish, kg) * valueMult(st));
  const r = record(st, fish, kg);
  st.coins += price; st.total += price; st.catches++;
  catchCard = { f: fish, kg, price, first: r.first, rec: r.rec && !r.first, t: 0 };
  mode = 'show'; modeT = 0;
  Hub.sound.play(fish.r >= 3 ? 'record' : fish.r >= 2 ? 'bonus' : 'eat');
  if (r.first) { note('📖 ' + T('Loài mới: ', 'New species: ') + '<b style="color:' + RAR[fish.r].c + '">' + esc(T(fish.vi, fish.en)) + '</b>'); if (tab === 'dex') renderSoon(); }
  checkAch(price);
}
function escaped() { mode = 'idle'; modeT = 0; Hub.sound.play('error'); note('💨 ' + T('Cá sổng mất rồi!', 'It got away!')); }

function checkAch() {
  Hub.unlock('first');
  if (st.catches >= 100) Hub.unlock('c100');
  if (st.catches >= 1000) Hub.unlock('c1000');
  if (fish && fish.r >= 3) Hub.unlock('legend');
  if (fish && night()) Hub.unlock('night');
  if (kg >= 500) Hub.unlock('big');
  if (st.total >= 1e6) Hub.unlock('rich');
  const all = ALL_FISH.every((f) => st.dex[f.id]); if (all) Hub.unlock('dexall');
  if (AREAS.some((a) => a.fish.every((f) => st.dex[f.id]))) Hub.unlock('dex1');
}

function update(dt) {
  tg += dt; st.clock += dt; modeT += dt;
  if ((rainT -= dt) <= 0) { rain = !rain; rainT = rain ? 60 + rnd() * 90 : 120 + rnd() * 200; if (rain) note('🌧️ ' + T('Trời mưa: cá hiếm và loài mùa mưa xuất hiện!', 'Rain: rare and rain-only fish appear!')); }
  // mèo câu hộ
  const iv = catInterval(st.up.catLv);
  while (catT.length < st.up.cats) catT.push(rnd() * iv);
  for (let i = 0; i < st.up.cats; i++) {
    if ((catT[i] -= dt) <= 0) {
      catT[i] += iv * (0.8 + rnd() * 0.4);
      const f = rollFish(rnd, st.area, st.up.bait, night(), rain), w = rollWeight(rnd, f, st.up.rod);
      const v = Math.max(1, Math.round(priceOf(f, w) * CAT_VALUE * valueMult(st)));
      st.coins += v; st.total += v;
      if (!st.dex[f.id]) { record(st, f, w); note('🐱 ' + T('Mèo câu được loài mới: ', 'A cat found a new species: ') + esc(T(f.vi, f.en))); }
      if (pops.length < 12) pops.push({ x: catX(i), y: 92, txt: '+' + fmt(v), t: 0 });
    }
  }
  for (const p of pops) { p.t += dt; p.y -= 18 * dt; }
  pops = pops.filter((p) => p.t < 1.2);
  // câu
  if (mode === 'idle') { if (st.auto && modeT > 0.8) cast(); }
  else if (mode === 'cast') { if (modeT >= 0.6) { mode = 'wait'; modeT = 0; biteAt = biteTime(st.up.bait) * (0.5 + rnd()); } }
  else if (mode === 'wait') { if (modeT >= biteAt) { mode = 'bite'; modeT = 0; Hub.sound.tone(880, 0.08, 'square', 0.12); Hub.vibrate && Hub.vibrate(30); } }
  else if (mode === 'bite') { if (st.auto && modeT > 0.3) hook(); else if (modeT > 1.3) { mode = 'idle'; modeT = 0; note(T('Chậm tay quá, cá ăn mồi chạy mất!', 'Too slow – the fish stole the bait!')); } }
  else if (mode === 'reel') reel(dt);
  else if (mode === 'show') { if (modeT > (st.auto ? 1.3 : 1.8)) { mode = 'idle'; modeT = 0; catchCard = null; } }
}
function reel(dt) {
  const zs = zoneSize(st.up.rod), sp = fishSpeed(fish, kg, st.up.rod);
  // cá đổi hướng ngẫu nhiên
  if ((fishRe -= dt) <= 0) { fishRe = (0.4 + rnd() * 1.2) / (0.6 + sp); fishT = rnd() < 0.2 ? (rnd() < 0.5 ? 0.05 : 0.95) : rnd(); }
  fishY += (fishT - fishY) * Math.min(1, sp * 2.2 * dt);
  let hold = holding;
  if (st.auto) { const c = zone.y + zs / 2; hold = c < fishY - zs * 0.1 || (c < fishY + zs * 0.15 && zone.v < -0.2); }
  zone.v += (hold ? 2.4 : -2.0) * dt; zone.v *= 0.985;
  zone.y += zone.v * dt;
  if (zone.y < 0) { zone.y = 0; zone.v = Math.abs(zone.v) * 0.3; }
  if (zone.y > 1 - zs) { zone.y = 1 - zs; zone.v = 0; }
  const inZ = fishY >= zone.y && fishY <= zone.y + zs;
  prog += inZ ? 0.3 * reelSpeed(st.up.reel) * (st.auto ? 0.8 : 1) * dt : -0.17 * dt;
  if (prog >= 1) caught(); else if (prog <= 0) escaped();
}

// ---------- Vẽ ----------
const catX = (i) => 14 + i * 13;
const gradCache = {};
function grad(ctx, key, y0, y1, c0, c1) {
  if (!gradCache[key]) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); gradCache[key] = g; }
  return gradCache[key];
}
function render() {
  const ctx = view.ctx, A = AREAS[st.area], n = night(), k = (st.clock % DAY_LEN) / DAY_LEN;
  ctx.fillStyle = grad(ctx, 's' + st.area, 0, WATER, A.sky[0], A.sky[1]); ctx.fillRect(0, 0, W, WATER);
  // mặt trời / mặt trăng
  const a = k * Math.PI * 2 - Math.PI / 2;
  if (!n) { ctx.fillStyle = '#fde3a0'; ctx.beginPath(); ctx.arc(W / 2 + Math.cos(a) * 140, 96 + Math.sin(a) * 70, 12, 0, 7); ctx.fill(); }
  // dải đất xa
  ctx.fillStyle = A.land; ctx.beginPath(); ctx.moveTo(0, WATER); ctx.quadraticCurveTo(90, WATER - 26, 190, WATER - 8); ctx.quadraticCurveTo(280, WATER - 22, W, WATER - 6); ctx.lineTo(W, WATER); ctx.fill();
  ctx.fillStyle = grad(ctx, 'w' + st.area, WATER, H, A.water[0], A.water[1]); ctx.fillRect(0, WATER, W, H - WATER);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) { const y = WATER + 14 + i * 16, o = (tg * (8 + i * 2) + i * 50) % 80; ctx.beginPath(); for (let x = -o; x < W; x += 80) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 10, y - 3, x + 20, y); } ctx.stroke(); }
  // bóng cá bơi
  ctx.fillStyle = 'rgba(30,40,80,.18)';
  for (let i = 0; i < 4; i++) { const x = ((tg * (10 + i * 4) + i * 97) % (W + 60)) - 30, y = WATER + 40 + i * 22; ctx.beginPath(); ctx.ellipse(x, y, 10 + i * 2, 4, 0, 0, 7); ctx.moveTo(x - 10 - i * 2, y); ctx.lineTo(x - 18 - i * 2, y - 4); ctx.lineTo(x - 18 - i * 2, y + 4); ctx.fill(); }
  // cầu cá
  ctx.fillStyle = '#b98a5a'; ctx.fillRect(0, WATER - 8, 120, 9); ctx.fillStyle = '#9a6e44'; for (let x = 8; x < 120; x += 26) ctx.fillRect(x, WATER - 2, 5, 30);
  ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let x = 0; x < 120; x += 15) ctx.fillRect(x, WATER - 8, 1, 9);
  // mèo
  for (let i = 0; i < st.up.cats; i++) drawCat(ctx, catX(i), WATER - 14, i);
  drawBong(ctx);
  // dây và phao
  if (mode !== 'idle' && mode !== 'show') {
    let bx = bob.x, by = WATER + 3 + Math.sin(tg * 3) * 1.5;
    if (mode === 'cast') { const q = modeT / 0.6; bx = ROD_TIP.x + (bob.x - ROD_TIP.x) * q; by = ROD_TIP.y + (WATER - ROD_TIP.y) * q - Math.sin(q * Math.PI) * 50; }
    if (mode === 'bite') by += 4 + Math.sin(tg * 30) * 2;
    if (mode === 'reel') { bx = bob.x - (bob.x - ROD_TIP.x - 20) * prog * 0.8 + Math.sin(tg * 9) * 6 * (fishY - 0.5); by = WATER + 6; }
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ROD_TIP.x, ROD_TIP.y);
    ctx.quadraticCurveTo((ROD_TIP.x + bx) / 2, mode === 'reel' ? (ROD_TIP.y + by) / 2 : by - 10, bx, by); ctx.stroke();
    ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(bx, by - 2, 4, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by - 2, 4, 0, Math.PI); ctx.fill();
    if (mode === 'bite') { ctx.fillStyle = '#e8536f'; ctx.font = '900 22px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.fillText('!', bx, by - 14 - Math.abs(Math.sin(tg * 12)) * 4); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(bx, by + 2, 8 + modeT * 14, 3 + modeT * 4, 0, 0, 7); ctx.stroke(); }
  }
  // mưa và đêm
  if (n) { ctx.fillStyle = 'rgba(30,25,70,.38)'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fdf3c8'; ctx.beginPath(); ctx.arc(300, 28, 10, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(253,243,200,.8)'; for (let i = 0; i < 14; i++) ctx.fillRect((i * 67 + 11) % W, (i * 29) % 80 + 4, 1.5, 1.5); }
  if (rain) { ctx.strokeStyle = 'rgba(220,235,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 40; i++) { const x = (i * 37 + tg * 60) % W, y = (i * 53 + tg * 260) % H; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 8); } ctx.stroke(); }
  // chữ nổi của mèo
  ctx.textAlign = 'center'; ctx.font = '800 10px "Be Vietnam Pro",system-ui';
  for (const p of pops) { ctx.globalAlpha = 1 - p.t / 1.2; ctx.fillStyle = '#4a3500'; ctx.fillText(p.txt, p.x, p.y); }
  ctx.globalAlpha = 1;
  // HUD
  ctx.textAlign = 'left'; ctx.font = '800 11px "Be Vietnam Pro",system-ui'; ctx.fillStyle = n || st.area === 5 ? '#f3effc' : '#352d5c';
  ctx.fillText(T(A.vi, A.en) + '  ' + (n ? '🌙' : '☀️') + (rain ? '🌧️' : ''), 8, 15);
  if (mode === 'idle' && !st.auto) { ctx.textAlign = 'center'; ctx.fillText(T('Chạm để thả câu', 'Tap to cast'), W / 2 + 40, WATER + 40); }
  if (mode === 'wait') { ctx.textAlign = 'center'; ctx.fillText(T('Chờ cá cắn câu...', 'Waiting for a bite...'), W / 2 + 40, WATER + 40); }
  if (mode === 'bite' && !st.auto) { ctx.textAlign = 'center'; ctx.fillStyle = '#e8536f'; ctx.fillText(T('CÁ CẮN! Chạm ngay!', 'BITE! Tap now!'), W / 2 + 40, WATER + 40); }
  if (mode === 'reel') drawReel(ctx);
  if (mode === 'show' && catchCard) drawCard(ctx);
}
function drawBong(ctx) {
  const x = 104, y = WATER - 24 + Math.sin(tg * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(x, WATER - 8, 14, 3, 0, 0, 7); ctx.fill();
  // cần câu
  const bend = mode === 'reel' ? 10 + Math.sin(tg * 14) * 3 : mode === 'bite' ? 6 : 0;
  ctx.strokeStyle = st.up.rod >= 26 ? '#f2c14e' : st.up.rod >= 11 ? '#5a5470' : '#b98a5a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 6, y + 4); ctx.quadraticCurveTo(x + 22, y - 22 + bend, ROD_TIP.x, ROD_TIP.y + bend); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(x, y - 12, 17, 5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, y - 14, 9, Math.PI, 0); ctx.fill(); // nón lá
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(x + 4, y - 25, 3.5, 6, 0.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c';
  if (mode === 'wait' && st.auto) { ctx.fillRect(x - 6, y - 1, 4, 1.5); ctx.fillRect(x + 3, y - 1, 4, 1.5); }
  else { ctx.beginPath(); ctx.arc(x - 4, y - 1, 2, 0, 7); ctx.arc(x + 5, y - 1, 2, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x - 9, y + 4, 2.2, 0, 7); ctx.arc(x + 10, y + 4, 2.2, 0, 7); ctx.fill();
}
const CATC = ['#f2c14e', '#9aa0b5', '#e0a050', '#f3effc', '#5a5470', '#f6a6c5', '#c8b08a', '#8a6fc8'];
function drawCat(ctx, x, y, i) {
  const c = CATC[i % CATC.length];
  ctx.strokeStyle = '#9a6e44'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 3, y); ctx.lineTo(x + 10, y - 12); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(x + 10, y - 12); ctx.lineTo(x + 11, WATER + 6); ctx.stroke();
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y + 3, 5, 5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, y - 3, 4.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 4, y - 5); ctx.lineTo(x - 3, y - 9); ctx.lineTo(x - 1, y - 6); ctx.moveTo(x + 4, y - 5); ctx.lineTo(x + 3, y - 9); ctx.lineTo(x + 1, y - 6); ctx.fill();
  ctx.fillStyle = '#352d5c'; ctx.fillRect(x - 2.2, y - 3.5, 1.2, 1.2); ctx.fillRect(x + 1, y - 3.5, 1.2, 1.2);
  ctx.strokeStyle = c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 4, y + 6); ctx.quadraticCurveTo(x - 9, y + 4 + Math.sin(tg * 3 + i) * 2, x - 8, y - 1); ctx.stroke();
}
function drawReel(ctx) {
  const x = 322, y0 = 24, h = 176, zs = zoneSize(st.up.rod);
  ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.beginPath(); ctx.roundRect(x - 6, y0 - 6, 40, h + 12, 10); ctx.fill();
  ctx.fillStyle = '#c8e6f0'; ctx.fillRect(x, y0, 18, h);
  ctx.fillStyle = 'rgba(63,180,122,.75)'; ctx.fillRect(x, y0 + h * (1 - zone.y - zs), 18, h * zs);
  drawFish(ctx, fish, x + 9, y0 + h * (1 - fishY), 7, 1);
  ctx.fillStyle = '#e6e0f5'; ctx.fillRect(x + 22, y0, 6, h);
  ctx.fillStyle = prog > 0.66 ? '#3fb47a' : prog > 0.33 ? '#f2c14e' : '#e8536f'; ctx.fillRect(x + 22, y0 + h * (1 - prog), 6, h * prog);
  if (!st.auto && modeT < 2.5) { ctx.fillStyle = '#352d5c'; ctx.textAlign = 'right'; ctx.font = '800 11px "Be Vietnam Pro",system-ui'; ctx.fillText(T('Giữ để nâng vùng xanh', 'Hold to raise the green bar'), x - 12, y0 + 10); ctx.fillText(T('Thả để hạ xuống', 'Release to lower it'), x - 12, y0 + 24); }
}
function drawCard(ctx) {
  const c = catchCard, R = RAR[c.f.r], k = Math.min(1, modeT * 4);
  ctx.save(); ctx.translate(W / 2 + 30, 92); ctx.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k);
  ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.roundRect(-110, -58, 220, 116, 16); ctx.fill();
  ctx.strokeStyle = R.c; ctx.lineWidth = 3; ctx.stroke();
  drawFish(ctx, c.f, 0, -18, 16, 1);
  ctx.textAlign = 'center'; ctx.fillStyle = R.c; ctx.font = '900 14px "Be Vietnam Pro",system-ui'; ctx.fillText(T(c.f.vi, c.f.en), 0, 16);
  ctx.fillStyle = '#352d5c'; ctx.font = '700 11px "Be Vietnam Pro",system-ui'; ctx.fillText(T(R.vi, R.en) + ' · ' + kgTxt(c.kg) + ' · 🪙 ' + fmt(c.price), 0, 33);
  if (c.first || c.rec) { ctx.fillStyle = '#e8862a'; ctx.font = '900 11px "Be Vietnam Pro",system-ui'; ctx.fillText(c.first ? T('✨ LOÀI MỚI!', '✨ NEW SPECIES!') : T('🏆 KỶ LỤC MỚI!', '🏆 NEW RECORD!'), 0, 49); }
  ctx.restore();
}
// Vẽ cá theo hình dáng (s) – dùng cả cho sổ tay
export function drawFish(ctx, f, x, y, r, dir) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir || 1, 1);
  const c = f.c, eye = (ex, ey, er) => { ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(ex, ey, er || r * 0.13, 0, 7); ctx.fill(); };
  ctx.fillStyle = c;
  const body = (rx, ry) => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill(); };
  const tail = (tx, s) => { ctx.beginPath(); ctx.moveTo(-tx + r * 0.2, 0); ctx.lineTo(-tx - r * s, -r * s); ctx.lineTo(-tx - r * s, r * s); ctx.closePath(); ctx.fill(); };
  switch (f.s) {
    case 'long': body(r * 1.6, r * 0.4); tail(r * 1.6, 0.4); eye(r * 1.1, -r * 0.1); break;
    case 'cat': body(r, r * 0.55); tail(r, 0.6); eye(r * 0.6, -r * 0.15); ctx.strokeStyle = '#352d5c'; ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.moveTo(r * 0.9, r * 0.1); ctx.lineTo(r * 1.4, r * 0.35); ctx.moveTo(r * 0.9, r * 0.15); ctx.lineTo(r * 1.3, r * 0.55); ctx.stroke(); break;
    case 'gold': body(r * 0.85, r * 0.7); ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.moveTo(-r * 0.6, 0); ctx.quadraticCurveTo(-r * 1.6, -r * 1.1, -r * 1.5, 0); ctx.quadraticCurveTo(-r * 1.6, r * 1.1, -r * 0.6, 0); ctx.fill(); ctx.globalAlpha = 1; eye(r * 0.45, -r * 0.15, r * 0.16); break;
    case 'crab': body(r * 0.9, r * 0.6); ctx.beginPath(); ctx.arc(-r * 1.1, -r * 0.6, r * 0.35, 0, 7); ctx.arc(r * 1.1, -r * 0.6, r * 0.35, 0, 7); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.12; ctx.beginPath(); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.moveTo(s * r * 0.6, r * 0.3); ctx.lineTo(s * r * (1 + i * 0.15), r * (0.7 + i * 0.15)); } ctx.stroke(); eye(-r * 0.25, -r * 0.55); eye(r * 0.25, -r * 0.55); break;
    case 'frog': body(r * 0.9, r * 0.7); ctx.beginPath(); ctx.arc(-r * 0.45, -r * 0.6, r * 0.3, 0, 7); ctx.arc(r * 0.45, -r * 0.6, r * 0.3, 0, 7); ctx.fill(); eye(-r * 0.45, -r * 0.62); eye(r * 0.45, -r * 0.62); break;
    case 'puff': body(r * 0.9, r * 0.9); ctx.strokeStyle = c; ctx.lineWidth = r * 0.1; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.63; ctx.moveTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); } ctx.stroke(); tail(r * 0.9, 0.35); eye(r * 0.4, -r * 0.2, r * 0.17); break;
    case 'squid': ctx.beginPath(); ctx.moveTo(r * 1.2, 0); ctx.quadraticCurveTo(r * 0.4, -r * 0.7, -r * 0.3, -r * 0.4); ctx.lineTo(-r * 0.3, r * 0.4); ctx.quadraticCurveTo(r * 0.4, r * 0.7, r * 1.2, 0); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.12; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(-r * 0.3, i * r * 0.15); ctx.quadraticCurveTo(-r * 0.9, i * r * 0.3 + Math.sin(tg * 6 + i) * r * 0.1, -r * 1.4, i * r * 0.35); } ctx.stroke(); eye(0, -r * 0.1); break;
    case 'flat': ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(0, -r * 0.9); ctx.lineTo(-r * 0.8, 0); ctx.lineTo(0, r * 0.9); ctx.closePath(); ctx.fill(); tail(r * 0.8, 0.35); eye(r * 0.45, -r * 0.15); break;
    case 'sword': body(r * 1.2, r * 0.42); tail(r * 1.2, 0.55); ctx.beginPath(); ctx.moveTo(r * 1.1, -r * 0.08); ctx.lineTo(r * 2, 0); ctx.lineTo(r * 1.1, r * 0.08); ctx.fill(); ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.3); ctx.lineTo(r * 0.1, -r * 1.1); ctx.lineTo(r * 0.5, -r * 0.3); ctx.fill(); eye(r * 0.8, -r * 0.1); break;
    case 'turtle': ctx.fillStyle = '#a8d8a0'; ctx.beginPath(); ctx.arc(r * 1.05, -r * 0.05, r * 0.3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(-r * 0.5, r * 0.55, r * 0.35, r * 0.15, 0.5, 0, 7); ctx.ellipse(r * 0.5, r * 0.55, r * 0.35, r * 0.15, -0.5, 0, 7); ctx.fill(); ctx.fillStyle = c; body(r * 0.85, r * 0.6); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = r * 0.06; ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, 7); ctx.stroke(); eye(r * 1.1, -r * 0.1); break;
    case 'star': ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); eye(-r * 0.15, -r * 0.05); eye(r * 0.15, -r * 0.05); break;
    case 'horse': ctx.beginPath(); ctx.ellipse(0, -r * 0.1, r * 0.35, r * 0.7, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(r * 0.2, -r * 0.8, r * 0.4, r * 0.25, 0.3, 0, 7); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.22; ctx.beginPath(); ctx.moveTo(0, r * 0.5); ctx.quadraticCurveTo(-r * 0.2, r * 1.1, r * 0.25, r * 1); ctx.stroke(); eye(r * 0.25, -r * 0.85); break;
    case 'jelly': ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(0, 0, r * 0.8, Math.PI, 0); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = r * 0.08; ctx.beginPath(); for (let i = -2; i <= 2; i++) { ctx.moveTo(i * r * 0.3, 0); ctx.quadraticCurveTo(i * r * 0.3 + Math.sin(tg * 4 + i) * r * 0.2, r * 0.6, i * r * 0.3, r * 1.1); } ctx.stroke(); ctx.globalAlpha = 1; break;
    case 'pearl': ctx.fillStyle = '#c8b0d8'; ctx.beginPath(); ctx.arc(0, r * 0.2, r, Math.PI, 0); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -r * 0.05, r * 0.45, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(246,166,197,.6)'; ctx.beginPath(); ctx.arc(-r * 0.15, -r * 0.2, r * 0.15, 0, 7); ctx.fill(); break;
    case 'angler': body(r * 0.9, r * 0.75); tail(r * 0.9, 0.45); ctx.strokeStyle = c; ctx.lineWidth = r * 0.08; ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.7); ctx.quadraticCurveTo(r * 0.9, -r * 1.5, r * 1.3, -r * 0.9); ctx.stroke(); ctx.fillStyle = '#fde3a0'; ctx.beginPath(); ctx.arc(r * 1.3, -r * 0.9, r * 0.2, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(r * 0.5, r * 0.2); ctx.lineTo(r * 0.6, r * 0.4); ctx.lineTo(r * 0.7, r * 0.2); ctx.fill(); eye(r * 0.35, -r * 0.25, r * 0.16); break;
    case 'whale': body(r * 1.5, r * 0.65); ctx.beginPath(); ctx.moveTo(-r * 1.3, 0); ctx.lineTo(-r * 2, -r * 0.6); ctx.lineTo(-r * 1.8, 0); ctx.lineTo(-r * 2, r * 0.3); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(r * 0.2, r * 0.35, r * 1.1, r * 0.22, 0, 0, Math.PI); ctx.fill(); eye(r * 0.9, -r * 0.05); break;
    default: body(r, r * 0.55); tail(r, 0.55); eye(r * 0.55, -r * 0.12);
  }
  ctx.restore();
}

// ---------- Nhập liệu ----------
function press() { if (mode === 'idle') cast(); else if (mode === 'wait' || mode === 'bite') hook(); else if (mode === 'show') { mode = 'idle'; modeT = 0.5; catchCard = null; cast(); } holding = true; }
const cv = $('cv');
cv.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
window.addEventListener('pointerup', () => { holding = false; });
window.addEventListener('pointercancel', () => { holding = false; });
$('castb').addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
document.addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input,select,textarea')) return;
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); if (!$('sheet').hidden) return; press(); }
  if (e.key === 'a' || e.key === 'A') toggleAuto();
});
document.addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') holding = false; });
function toggleAuto() { st.auto = !st.auto; Hub.sound.play('click'); refreshBar(); }
$('autob').addEventListener('click', toggleAuto);

// ---------- Thanh và bảng ----------
let barKey = '';
function refreshBar() {
  const inc = catIncomePerSec(st);
  const key = [fmt(st.coins), fmt(inc), st.auto, Hub.lang(), mode === 'reel'].join('|'); if (key === barKey) return; barKey = key;
  $('r-coins').textContent = '🪙 ' + fmt(st.coins);
  $('r-inc').hidden = !inc; $('r-inc').textContent = '🐱 +' + fmt(inc) + '/s';
  $('autob').setAttribute('aria-pressed', !!st.auto); $('autob').textContent = st.auto ? T('🌙 Đang treo máy', '🌙 Idling') : T('Tự câu', 'Auto fish');
  $('castb').textContent = mode === 'reel' ? T('Giữ để kéo', 'Hold to reel') : '🎣 ' + T('Thả câu', 'Cast');
}
const TABS = [['shop', '🛒', 'Cửa hàng', 'Shop'], ['areas', '🗺️', 'Vùng câu', 'Spots'], ['dex', '📖', 'Sổ tay cá', 'Fishdex'], ['stats', '🏅', 'Thành tích', 'Records']];
let tab = 'shop';
function refreshTabs() { $('tabs').innerHTML = TABS.map(([id, ic, vi, en]) => '<button role="tab" data-tab="' + id + '" aria-selected="' + (tab === id) + '"><span class="ti">' + ic + '</span> <span>' + T(vi, en) + '</span></button>').join(''); }
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; Hub.sound.play('open'); refreshTabs(); renderPanel(); $('panel').scrollTop = 0; });
let renderT = 0;
function renderSoon() { if (!renderT) renderT = setTimeout(() => { renderT = 0; renderPanel(); }, 300); }
function upgInfo(k, lv) {
  switch (k) {
    case 'rod': return rodName(lv, T) + ' · ' + T('vùng xanh ', 'bar ') + Math.round(zoneSize(lv) * 100) + '% · ' + T('giá cá ', 'value ') + '+' + Math.round((lv - 1) * 4) + '%';
    case 'bait': return T('cá cắn sau ~', 'bites in ~') + (Math.round(biteTime(lv) * 10) / 10) + 's · ' + T('cá hiếm ', 'rare ') + '×' + rareBonus(lv).toFixed(2);
    case 'reel': return T('tốc độ kéo ', 'reel speed ') + '×' + reelSpeed(lv).toFixed(2);
    case 'cats': return lv + T(' mèo câu hộ (', ' cats fishing (') + Math.round(CAT_VALUE * 100) + T('% giá trị)', '% value)');
    case 'catLv': return T('mỗi mèo câu 1 con/', 'each cat lands 1 fish per ') + (Math.round(catInterval(lv) * 10) / 10) + 's';
    default: return T('giá cá ', 'fish value ') + '+' + lv * 5 + '%';
  }
}
function renderShop() {
  let h = '<div class="card"><h3>🛒 ' + T('Cửa hàng câu cá', 'Tackle shop') + '</h3><p class="muted">' + T('Cần tốt giúp vùng xanh to hơn và ra cá nặng hơn. Mồi giúp cá cắn nhanh và gặp cá hiếm. Mèo câu hộ kể cả khi bạn tắt game (tối đa 8 giờ).', 'A better rod widens the green bar and lands heavier fish. Bait brings faster bites and rarer fish. Cats keep fishing even when the game is closed (up to 8 h).') + '</p></div>';
  for (const k of Object.keys(UPG)) {
    const U = UPG[k], lv = st.up[k], max = lv >= U.max, c = upgCost(k, lv);
    const locked = (k === 'catLv' && !st.up.cats);
    h += '<div class="card skc"><div class="ic">' + U.icon + '</div><div><b>' + T(U.vi, U.en) + '</b> <span class="pill">' + T('Cấp ', 'Lv ') + lv + '/' + U.max + '</span><p class="muted">' + upgInfo(k, lv) + (max ? '' : '<br>→ ' + upgInfo(k, lv + 1)) + '</p></div>' +
      '<button class="btn pri" data-up="' + k + '"' + (max || locked || st.coins < c ? ' disabled' : '') + '>' + (max ? T('Tối đa', 'Max') : locked ? T('Cần mèo', 'Need cat') : '🪙 ' + fmt(c)) + '</button></div>';
  }
  return h;
}
function renderAreas() {
  return AREAS.map((A, i) => {
    const have = st.areas.includes(i), n = A.fish.filter((f) => st.dex[f.id]).length;
    let btn;
    if (st.area === i) btn = '<span class="pill">📍 ' + T('Đang câu', 'Here') + '</span>';
    else if (have) btn = '<button class="btn pri" data-go="' + i + '">' + T('Tới đây', 'Go') + '</button>';
    else btn = '<button class="btn warm" data-buy="' + i + '"' + (canBuyArea(st, i) ? '' : ' disabled') + '>🔓 🪙 ' + fmt(A.cost) + '</button>';
    return '<div class="card reg" style="--rc:' + A.water[0] + '"><h3>' + T(A.vi, A.en) + '<small>📖 ' + n + '/' + A.fish.length + '</small></h3><p class="muted">' +
      (have ? T('Trung bình mỗi con ~', 'Average catch ~') + '🪙 ' + fmt(avgCatch(i, st.up.bait, st.up.rod) * valueMult(st)) : T('Yêu cầu ', 'Needs ') + rodName(A.rod, T) + ' (' + T('cần cấp ', 'rod lv ') + A.rod + ')' + (st.up.rod >= A.rod ? ' ✔' : '')) +
      (n === A.fish.length ? ' · ✨ ' + T('Đủ bộ: +10% giá cá', 'Complete: +10% value') : '') + '</p>' + btn + '</div>';
  }).join('');
}
const imgCache = {};
function fishImg(f) {
  if (imgCache[f.id]) return imgCache[f.id];
  const c = document.createElement('canvas'); c.width = 128; c.height = 80; const x = c.getContext('2d'); x.scale(2, 2);
  drawFish(x, f, 34, 20, 13, 1); return (imgCache[f.id] = c.toDataURL());
}
function renderDex() {
  const total = ALL_FISH.filter((f) => st.dex[f.id]).length;
  let h = '<div class="card"><h3>📖 ' + T('Sổ tay cá', 'Fishdex') + '<small>' + total + '/' + ALL_FISH.length + '</small></h3><p class="muted">' + T('Mỗi loài mới +2% giá bán mọi con cá; đủ 8 loài một vùng thêm +10%. 🌙 chỉ có ban đêm, 🌧️ chỉ khi mưa. Hiện tại: ', 'Each species adds +2% to all fish value; a full spot adds +10%. 🌙 night only, 🌧️ rain only. Current bonus: ') + '<b>+' + Math.round(collectionBonus(st) * 100) + '%</b></p></div>';
  AREAS.forEach((A) => {
    h += '<div class="card"><h3>' + T(A.vi, A.en) + '</h3><div class="dex">';
    for (const f of A.fish) {
      const d = st.dex[f.id], R = RAR[f.r], tag = f.t === 'night' ? '🌙' : f.t === 'rain' ? '🌧️' : '';
      h += d ? '<button class="fc" style="--c:' + R.c + '" data-fish="' + f.id + '"><img src="' + fishImg(f) + '" alt="" width="64" height="40"><b>' + esc(T(f.vi, f.en)) + '</b><small>' + T(R.vi, R.en) + ' ' + tag + '</small><small>🏆 ' + kgTxt(d.best) + ' · ×' + d.n + '</small></button>'
        : '<div class="fc unk"><span>?</span><small>' + T(R.vi, R.en) + ' ' + tag + '</small></div>';
    }
    h += '</div></div>';
  });
  return h;
}
function renderStats() {
  const un = Hub.unlocked() || {}, ach = Hub.meta.achievements || [];
  let h = '<div class="card"><h3>📊 ' + T('Thống kê', 'Statistics') + '</h3><div class="stats">' +
    [['🎣', T('Cá đã câu', 'Fish caught'), fmt(st.catches)], ['🪙', T('Tổng thu nhập', 'Total earned'), fmt(st.total)], ['🐱', T('Mèo kiếm mỗi giây', 'Cat income/s'), fmt(catIncomePerSec(st))], ['📖', T('Thưởng sưu tập', 'Collection bonus'), '+' + Math.round(collectionBonus(st) * 100) + '%'], ['💰', T('Hệ số giá cá', 'Value multiplier'), '×' + valueMult(st).toFixed(2)]]
      .map(([i, a, b]) => '<span><i>' + i + ' ' + a + '</i>' + b + '</span>').join('') + '</div></div>';
  h += '<div class="card"><h3>🏅 ' + T('Thành tích', 'Achievements') + '</h3><div class="ach">' + ach.map((a) => '<div class="' + (un[a.id] ? 'on' : '') + '">' + a.icon + ' <b>' + esc(T(a.name, a.name_en)) + '</b><br>' + esc(T(a.desc, a.desc_en)) + '</div>').join('') + '</div>' +
    '<div class="row" style="margin-top:10px"><button class="btn" data-a="reset">🗑️ ' + T('Chơi lại từ đầu', 'Reset save') + '</button></div></div>';
  return h;
}
// [w24] đang nhấn (ngón tay / chuột) trong bảng: hoãn vẽ lại tới khi nhả. Vẽ lại giữa lúc nhấn thay nút dưới ngón tay
// → trình duyệt không phát click (nhấn và nhả trên hai nút khác nhau) → "bấm không ăn". Nhả ra là vẽ bù ngay.
let panelPress = false, panelLate = false, pressAt = 0;
$('panel').addEventListener('pointerdown', () => { panelPress = true; pressAt = performance.now(); }, true);
['pointerup', 'pointercancel'].forEach((ev) => addEventListener(ev, () => {
  if (!panelPress) return; panelPress = false;
  if (panelLate) { panelLate = false; setTimeout(renderPanel, 0); } // sau click của lần nhả này
}, true));
function renderPanel() {
  if (document.hidden) return; // vẽ lại khi quay về tab
  if (panelPress && performance.now() - pressAt < 1500) { panelLate = true; return; } // nhả ngoài khung không về: tối đa 1.5 s
  const p = $('panel'), top = p.scrollTop;
  p.innerHTML = tab === 'shop' ? renderShop() : tab === 'areas' ? renderAreas() : tab === 'dex' ? renderDex() : renderStats();
  p.scrollTop = top;
}
let shopKey = '';
function refreshShopLazy() {
  if (tab !== 'shop' && tab !== 'areas') return;
  const key = Object.keys(UPG).map((k) => st.coins >= upgCost(k, st.up[k])).join() + AREAS.map((_, i) => canBuyArea(st, i)).join() + Hub.lang();
  if (key !== shopKey) { shopKey = key; renderPanel(); }
}
$('panel').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.up) { const c = upgCost(d.up, st.up[d.up]); if (st.coins < c || st.up[d.up] >= UPG[d.up].max) return; st.coins -= c; st.up[d.up]++; Hub.sound.play('bonus'); if (d.up === 'cats') Hub.unlock('cat1'); if (st.up.cats >= 8) Hub.unlock('cats8'); if (st.up.rod >= 40) Hub.unlock('rodmax'); }
  else if (d.buy) { const i = +d.buy; if (!canBuyArea(st, i)) return; st.coins -= AREAS[i].cost; st.areas.push(i); st.area = i; Hub.sound.play('record'); note('🗺️ ' + T('Mở vùng mới: ', 'New spot: ') + esc(T(AREAS[i].vi, AREAS[i].en))); if (i === AREAS.length - 1) Hub.unlock('deep'); }
  else if (d.go) { st.area = +d.go; mode = 'idle'; modeT = 0; Hub.sound.play('click'); }
  else if (d.fish) { const f = ALL_FISH.find((x) => x.id === d.fish), dd = st.dex[f.id], R = RAR[f.r]; sheet('<div class="box" style="--c:' + R.c + '"><h2>' + esc(T(f.vi, f.en)) + '</h2><div class="meta">' + T(R.vi, R.en) + ' · ' + T(AREAS[f.area].vi, AREAS[f.area].en) + (f.t === 'night' ? T(' · ban đêm', ' · night') : f.t === 'rain' ? T(' · khi mưa', ' · rain') : '') + '</div><img src="' + fishImg(f) + '" alt="" width="128" height="80"><ul class="lines"><li><span>⚖️ ' + T('Cân nặng', 'Weight') + '</span><b>' + kgTxt(f.w[0]) + ' – ' + kgTxt(f.w[1]) + '</b></li><li><span>🏆 ' + T('Kỷ lục của bạn', 'Your record') + '</span><b>' + kgTxt(dd.best) + '</b></li><li><span>🎣 ' + T('Đã câu', 'Caught') + '</span><b>' + dd.n + '</b></li><li><span>🪙 ' + T('Giá', 'Price') + '</span><b>' + fmt(f.p * valueMult(st)) + '/kg</b></li></ul><div class="row"><button class="btn pri" data-a="close">' + T('Đóng', 'Close') + '</button></div></div>'); return; }
  else if (d.a === 'reset') { sheet('<div class="box" style="--c:#c73a5c"><h2>🗑️ ' + T('Xóa toàn bộ tiến trình?', 'Erase all progress?') + '</h2><p class="muted">' + T('Không thể hoàn tác.', 'This cannot be undone.') + '</p><div class="row"><button class="btn" data-a="reset-ok" style="background:#c73a5c;color:#fff">' + T('Xóa', 'Erase') + '</button><button class="btn" data-a="close">' + T('Hủy', 'Cancel') + '</button></div></div>'); return; }
  else return;
  shopKey = ''; renderPanel(); refreshBar();
});
function sheet(html) { const s = $('sheet'); s.innerHTML = html; s.hidden = false; const f = s.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; }
$('sheet').addEventListener('click', (e) => {
  if (e.target === $('sheet')) return closeSheet();
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'close') closeSheet();
  if (b.dataset.a === 'reset-ok') { closeSheet(); Hub.set('save', null); st = load(); catT = []; mode = 'idle'; shopKey = ''; renderPanel(); refreshBar(); save(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });

// ---------- Vắng mặt ----------
function offline() {
  const secs = Math.min(OFFLINE_MAX, (Date.now() - (st.seen || Date.now())) / 1000);
  st.seen = Date.now();
  st.clock += Math.max(0, secs);
  if (secs < 60) return;
  const g = offlineGain(st, secs); if (g <= 0) return;
  st.coins += g; st.total += g;
  const hh = Math.floor(secs / 3600), mm = Math.floor(secs % 3600 / 60);
  sheet('<div class="box"><h2>🐱 ' + T('Các bé mèo đã câu hộ bạn', 'Your cats kept fishing') + '</h2><p class="meta">' + (hh ? hh + T(' giờ ', ' h ') : '') + mm + T(' phút vắng mặt', ' min away') + '</p><ul class="lines"><li><span>🪙 ' + T('Thu được', 'Earned') + '</span><b>+' + fmt(g) + '</b></li></ul><p class="muted">' + T('Mèo câu hộ tối đa 8 giờ. Thuê thêm mèo và huấn luyện để kiếm nhiều hơn.', 'Cats fish for up to 8 hours. Hire and train more cats to earn more.') + '</p><div class="row"><button class="btn pri" data-a="close">' + T('Nhận', 'Collect') + '</button></div></div>');
}

offline();
refreshTabs(); renderPanel(); refreshBar();
Hub.started();
Hub.loop(update, render, 30).start();
let n = 0;
setInterval(() => { refreshBar(); refreshShopLazy(); if (++n % 40 === 0) save(); }, 250);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); bgLast = Date.now(); } else { bgRun(true); offline(); refreshBar(); renderPanel(); } });
window.addEventListener('pagehide', save);
// ---------- Chạy nền khi chuyển sang tab/cửa sổ khác ----------
// Trình duyệt ngừng vẽ khi tab bị ẩn, nên mỗi giây (hoặc mỗi phút nếu trình duyệt hãm đồng hồ) ta tự chạy bù phần thời gian đã trôi.
Hub.idle = true;
let bgLast = Date.now();
function bgRun(final) {
  const now = Date.now();
  if ((!document.hidden && !final) || Hub.paused) { bgLast = now; return; }
  const real = (now - bgLast) / 1000, sim = Math.min(900, real); bgLast = now;
  for (let i = 0, n = Math.floor(sim * 30); i < n; i++) update(1 / 30);
  st.seen = now - (real - sim) * 1000;
}
setInterval(bgRun, 1000);

Hub.on('settings', () => { barKey = ''; shopKey = ''; refreshTabs(); renderPanel(); refreshBar(); });
window.__cc = { get st() { return st; }, get mode() { return mode; }, get prog() { return prog; }, get zone() { return zone; }, get fishY() { return fishY; }, zs: () => zoneSize(st.up.rod), press, release: () => { holding = false; }, save, offline, setTab: (t) => { tab = t; refreshTabs(); renderPanel(); }, give: (c) => { st.coins += c; } };

// [w28] nút menu ☰ của game: mở thẻ menu của Hub (tạm dừng: Tiếp tục, Chơi lại, Cài đặt nhanh – âm thanh, rung, Cỡ nút –, Hướng dẫn, Thoát game);
// game đã có ☰ riêng → tắt nút ☰ chung do Hub chèn
try { Hub.menuBtn = false; } catch (e) { /* */ }
{ const mb = document.getElementById('gmenu'); if (mb) mb.addEventListener('click', (e) => { e.preventDefault(); if (Hub.paused) return; if (Hub.menu) Hub.menu(); else Hub.pause(); }); }
