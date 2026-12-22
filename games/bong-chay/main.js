// Bông Chạy Đường Dài – chạy vô tận: chạm để nhảy (nhảy 2 lần trên không), né đá, khúc gỗ, hàng rào và ong.
import { W, H, GROUND, PX, PW, PH, newRun, step, jump, release, meters, score } from './logic.js';

const Hub = window.Hub;
const T = (vi, en) => Hub.t(vi, en);
const $ = (id) => document.getElementById(id);
const cv = $('cv');
let bestCache = 0, r = null, state = 'ready', mode = Hub.get('mode', 'endless'), parts = [], tG = 0, squash = 0, flash = 0, held = false;
// Khung nhìn tự co theo màn hình: dọc thì hẹp lại (tối thiểu 460) để hình to hơn
const ctx = cv.getContext('2d');
let VW = W, OY = 0; // OY: phần trời thêm phía trên khi màn dọc (canvas cao hơn, không còn dải nhỏ giữa màn)
function fit() {
  const box = cv.parentElement, bw = box.clientWidth, bh = box.clientHeight;
  if (!bw || !bh) return;
  VW = Math.max(460, Math.min(W, Math.round(bw / bh * H)));
  const sc = Math.min(bw / VW, bh / H), dpr = Math.min(devicePixelRatio || 1, 2), VH = Math.round(Math.max(H, Math.min(H * 2.3, bh / sc - 4))); OY = VH - H;
  cv.style.width = Math.floor(VW * sc) + 'px'; cv.style.height = Math.floor(VH * sc) + 'px';
  cv.width = Math.round(VW * sc * dpr); cv.height = Math.round(VH * sc * dpr);
  ctx.setTransform(sc * dpr, 0, 0, sc * dpr, 0, OY * sc * dpr);
}
new ResizeObserver(fit).observe(cv.parentElement); addEventListener('resize', fit); fit();

function seed() { return mode === 'daily' ? Hub.daily.seed : (Math.random() * 1e9) | 0; }
function reset() { bestCache = Hub.best(mode) || 0; r = newRun(seed()); state = 'ready'; parts = []; Hub.music.stop(); labels(); }
function startRun() { if (state !== 'ready') return; state = 'run'; Hub.started(); Hub.music.start(132); }
function press() {
  if (Hub.paused) return;
  if (state === 'over') return;
  if (state === 'ready') startRun();
  held = true;
  const j = jump(r);
  if (j) { Hub.sound.tone(j === 'jump' ? 520 : 700, 0.08, 'square', 0.12); squash = -0.25; if (j === 'jump2') burst(PX + PW / 2, r.y + PH, '#ffffff', 8); }
}
function unpress() { if (held && r) release(r); held = false; }
function burst(x, y, c, n) { if (Hub.reducedMotion) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 40 + Math.random() * 120; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.5, c }); } }

function update(dt) {
  tG += dt;
  let j = 0; for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; p.life -= dt; if (p.life > 0) parts[j++] = p; } parts.length = j;
  // bụi chân khi chạy trên mặt đất
  if (state === 'run' && !Hub.reducedMotion && r && r.y + PH >= GROUND - 1 && Math.random() < dt * 14) parts.push({ x: PX + 4, y: GROUND - 2, vx: -60 - Math.random() * 60, vy: -30 - Math.random() * 40, life: 0.35, c: 'rgba(200,170,120,.8)' });
  squash *= Math.pow(0.001, dt);
  flash = Math.max(0, flash - dt);
  if (state !== 'run') return;
  const ev = step(r, dt);
  for (const e of ev) {
    if (e === 'coin') { Hub.sound.play('eat'); burst(PX + PW, r.y + PH / 2, '#f2c14e', 5); if (r.coinsGot === 100) Hub.unlock('coins100'); }
    else if (e === 'shield') { Hub.sound.play('bonus'); Hub.toast(T('Lá chắn: đỡ được 1 lần va', 'Leaf shield: blocks one hit')); }
    else if (e === 'block') { Hub.sound.play('flag'); Hub.vibrate(30); flash = 0.3; Hub.unlock('shield'); burst(PX + PW, r.y + PH / 2, '#5cc49a', 14); }
    else if (e === 'land') { squash = 0.3; if (!Hub.reducedMotion) for (let k = 0; k < 6; k++) parts.push({ x: PX + PW / 2 + (k - 2.5) * 5, y: GROUND - 2, vx: (k - 2.5) * 30, vy: -40 - Math.random() * 40, life: 0.4, c: 'rgba(200,170,120,.85)' }); }
    else if (e === 'hit') die();
  }
  const m = meters(r);
  if (m >= 500) Hub.unlock('m500');
  if (m >= 2000) Hub.unlock('m2000');
}
function die() {
  state = 'over'; Hub.music.stop(); Hub.sound.play('lose'); Hub.vibrate(60); flash = 0.4;
  burst(PX + PW / 2, r.y + PH / 2, '#7b68c8', 20);
  const sc = score(r), m = meters(r);
  if (mode === 'daily' && !Hub.daily.done()) { Hub.daily.complete({ score: sc }); Hub.unlock('daily'); }
  Hub.gameOver({ score: sc, mode, title: T('Bông vấp ngã rồi!', 'Bông tripped!'), lines: ['🏃 ' + m + ' m · 🪙 ' + r.coinsGot + ' ' + T('xu', 'coins')], delay: 800 });
}

// ---------- Vẽ ----------
function mix(a, b, t) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const c = (s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t); return 'rgb(' + c(16) + ',' + c(8) + ',' + c(0) + ')'; }
// chu kỳ ngày → hoàng hôn → đêm → bình minh, mỗi pha 400 m
function sky() {
  const ph = ((r ? meters(r) : 0) / 400) % 4, i = Math.floor(ph), f = ph - i;
  const P = [['#bfe6ff', '#fdf3e7'], ['#f7b4a6', '#fde3a0'], ['#2b2550', '#5a4a8a'], ['#f6c5d8', '#d8ecff']];
  const a = P[i], b = P[(i + 1) % 4], k = Math.max(0, (f - 0.7) / 0.3);
  return { top: mix(a[0], b[0], k), bot: mix(a[1], b[1], k), night: (i === 2 ? 1 - k : i === 1 ? k : 0) };
}
function hills(off, y, amp, col, period) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
  const hy = (x) => y - amp * (0.6 + 0.4 * Math.sin((x + off) / period)) * (0.7 + 0.3 * Math.sin((x + off) / (period * 0.37)));
  for (let x = 0; x < VW; x += 16) ctx.lineTo(x, hy(x));
  ctx.lineTo(VW, hy(VW)); ctx.lineTo(VW, H); ctx.fill();
}
function rr(x, y, w, h, rad) { ctx.beginPath(); ctx.roundRect(x, y, w, h, rad); }
function drawObs(o) {
  if (o.type === 'rock') {
    ctx.fillStyle = '#9a93b5'; rr(o.x, o.y, o.w, o.h + 2, Math.min(10, o.w / 2)); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(o.x + 4, o.y + 4, o.w * 0.4, 5, 3); ctx.fill();
  } else if (o.type === 'log') {
    ctx.fillStyle = '#b98a52'; rr(o.x, o.y, o.w, o.h, 8); ctx.fill();
    ctx.fillStyle = '#e7c48f'; ctx.beginPath(); ctx.ellipse(o.x + o.w - 6, o.y + o.h / 2, 5, o.h / 2 - 1, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6236'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(o.x + o.w - 6, o.y + o.h / 2, 2.5, o.h / 4, 0, 0, 7); ctx.stroke();
  } else if (o.type === 'fence') {
    ctx.fillStyle = '#c89a62';
    rr(o.x, o.y, 8, o.h, 3); ctx.fill(); rr(o.x + o.w - 8, o.y, 8, o.h, 3); ctx.fill();
    rr(o.x - 2, o.y + 6, o.w + 4, 6, 2); ctx.fill(); rr(o.x - 2, o.y + o.h * 0.6, o.w + 4, 6, 2); ctx.fill();
  } else if (o.type === 'bee') {
    const flap = Math.sin(tG * 40) * 4;
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(o.x + 12, o.y - 2 + flap * 0.3, 7, 5 + flap * 0.4, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(o.x + 13, o.y + 10, 13, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#352d5c'; ctx.fillRect(o.x + 10, o.y + 2, 4, 16); ctx.fillRect(o.x + 17, o.y + 3, 4, 14);
    ctx.beginPath(); ctx.arc(o.x + 4, o.y + 8, 2, 0, 7); ctx.fill();
  }
}
function drawHero(x, y) {
  const s = squash, w = 13 * (1 + s), h = 12 * (1 - s);
  ctx.save(); ctx.translate(x + PW / 2, y + PH);
  if (r && r.hitT > 0 && Math.floor(tG * 20) % 2) ctx.globalAlpha = 0.5;
  if (r && r.shield) { ctx.strokeStyle = 'rgba(92,196,154,.8)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, -h, 19, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#7b68c8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -h, w, h, 0, 0, 7); ctx.fill(); ctx.stroke();
  const run = r && r.ground && state === 'run' ? Math.sin(tG * 24) * 3 : 0;
  ctx.fillStyle = '#7b68c8'; ctx.fillRect(-7 + run, -3, 5, 3); ctx.fillRect(2 - run, -3, 5, 3);
  ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(3, -2 * h - 3, 4, 7, 0.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c';
  if (state === 'over') { ctx.font = '700 9px system-ui'; ctx.textAlign = 'center'; ctx.fillText('× ×', 3, -h + 1); }
  else { ctx.fillRect(-1, -h - 4, 2.5, 5); ctx.fillRect(6, -h - 4, 2.5, 5); }
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(-4, -h + 3, 2.2, 0, 7); ctx.arc(11, -h + 3, 2.2, 0, 7); ctx.fill();
  ctx.restore();
}
function render() {
  if (!r) return;
  const sk = sky(), d = r.dist;
  const g = ctx.createLinearGradient(0, -OY, 0, GROUND); g.addColorStop(0, sk.top); g.addColorStop(1, sk.bot);
  ctx.fillStyle = g; ctx.fillRect(0, -OY, VW, H + OY);
  // mặt trời / mặt trăng + sao
  if (sk.night > 0.05) {
    ctx.globalAlpha = sk.night; ctx.fillStyle = '#fff';
    for (let i = 0; i < 26; i++) { const x = (i * 97 + 13) % VW, y = (i * 53) % 150 + 8; ctx.fillRect(x, y, 2, 2); }
    ctx.fillStyle = '#fdf3c8'; ctx.beginPath(); ctx.arc(VW - 120, 60, 20, 0, 7); ctx.fill(); ctx.fillStyle = sk.top; ctx.beginPath(); ctx.arc(VW - 110, 54, 17, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (sk.night < 0.95) { ctx.globalAlpha = 1 - sk.night; ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(VW - 120, 62, 22, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  // mây
  ctx.fillStyle = sk.night > 0.5 ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.85)';
  for (let i = 0; i < 4; i++) { const x = ((i * 230 - d * 0.08) % (VW + 200) + VW + 200) % (VW + 200) - 100, y = 40 + i * 22; ctx.beginPath(); ctx.ellipse(x, y, 34, 12, 0, 0, 7); ctx.ellipse(x + 22, y - 8, 22, 12, 0, 0, 7); ctx.fill(); }
  hills(d * 0.15, GROUND - 20, 70, sk.night > 0.5 ? '#3e3570' : '#cbbff0', 120);
  hills(d * 0.35 + 400, GROUND, 40, sk.night > 0.5 ? '#2f6f5a' : '#a8dcc0', 80);
  // mặt đất
  ctx.fillStyle = sk.night > 0.5 ? '#3a6b55' : '#7fcf9f'; ctx.fillRect(0, GROUND, VW, 8);
  ctx.fillStyle = sk.night > 0.5 ? '#5a4a3a' : '#e7c48f'; ctx.fillRect(0, GROUND + 8, VW, H - GROUND - 8);
  ctx.fillStyle = 'rgba(0,0,0,.08)';
  for (let x = -((d * 1) % 48); x < VW; x += 48) ctx.fillRect(x, GROUND + 18, 20, 3);
  // xu, vật phẩm, chướng ngại
  for (const c of r.coins) { const sx = Math.abs(Math.cos(tG * 5 + c.x * 0.02)); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 7 * sx + 1, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff3c4'; ctx.fillRect(c.x - 1, c.y - 4, 2 * sx, 8); }
  for (const it of r.items) { ctx.fillStyle = 'rgba(92,196,154,.25)'; ctx.beginPath(); ctx.arc(it.x, it.y + Math.sin(tG * 4) * 4, 14, 0, 7); ctx.fill(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(it.x, it.y + Math.sin(tG * 4) * 4, 5, 9, 0.6, 0, 7); ctx.fill(); }
  for (const o of r.obs) drawObs(o);
  drawHero(PX, r.y);
  for (const p of parts) { ctx.globalAlpha = Math.max(0, p.life * 2); ctx.fillStyle = p.c; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
  ctx.globalAlpha = 1;
  if (flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + flash + ')'; ctx.fillRect(0, -OY, VW, H + OY); }
  // HUD (luôn ở mép trên canvas)
  ctx.save(); ctx.translate(0, -OY);
  ctx.textAlign = 'left'; ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillStyle = sk.night > 0.5 ? '#fff' : '#352d5c';
  ctx.fillText('🏃 ' + meters(r) + ' m', 14, 28);
  ctx.fillText('🪙 ' + r.coinsGot, 14, 52);
  ctx.textAlign = 'right'; ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText((mode === 'daily' ? '📅 ' : '') + T('Kỷ lục ', 'Best ') + (bestCache || 0), VW - 14, 26);
  if (r.shield) ctx.fillText('🍃 ' + T('Lá chắn', 'Shield'), VW - 14, 46);
  ctx.restore();
  if (state === 'ready') {
    ctx.textAlign = 'center'; ctx.font = '800 22px system-ui, sans-serif'; ctx.fillStyle = '#5a46b0';
    ctx.fillText(Hub.isTouch ? T('Chạm để chạy & nhảy', 'Tap to run & jump') : T('Nhấn Space / ↑ để chạy', 'Press Space / ↑ to run'), VW / 2, 120);
    ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = '#6b6488';
    ctx.fillText(T('Chạm lần nữa trên không để nhảy đôi', 'Tap again in the air to double-jump'), VW / 2, 148);
    ctx.fillText(T('Nhấn nhẹ để nhảy thấp', 'A short tap makes a low hop'), VW / 2, 170);
  }
}

// ---------- Điều khiển ----------
const area = $('area');
area.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); press(); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) area.addEventListener(ev, unpress);
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'KeyW', 'KeyZ'].includes(e.code)) { e.preventDefault(); if (!e.repeat) press(); }
});
addEventListener('keyup', (e) => { if (['Space', 'ArrowUp', 'KeyW', 'KeyZ'].includes(e.code)) unpress(); });
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); mode = b.dataset.mode; Hub.set('mode', mode); b.blur(); reset(); }; });
function labels() {
  const dd = Hub.daily.done();
  const m = { endless: '♾️ ' + T('Vô tận', 'Endless'), daily: '📅 ' + T('Hôm nay', 'Today') + (dd ? ' ✅' : '') };
  document.querySelectorAll('[data-mode]').forEach((b) => { b.textContent = m[b.dataset.mode]; b.setAttribute('aria-pressed', b.dataset.mode === mode); });
}
Hub.on('restart', reset);
if (Hub.race) Hub.race.adapt({ start: () => startRun(), score: () => (r ? score(r) : null) }); // [w25] Đua online: chạy ngay khi hết đếm ngược
Hub.on('pause', () => { Hub.music.stop(); unpress(); });
Hub.on('resume', () => { if (state === 'run') Hub.music.start(132); });
Hub.on('settings', labels);
reset();
Hub.loop(update, render, 120).start();
