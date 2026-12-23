// Đồng Cỏ Bươm Bướm – rón rén đưa vợt, bắt bướm, ghi vào sổ tay 30 loài qua 4 khu vườn; đua 2 người.
import { Hub, T, app, snd, store, particles, rr, txt, pill, IC, star, clamp, lerp, shade, easeOut, easeBack, rng, difficulty } from './kit.js';
const DF = difficulty(); // w21: độ khó – bướm bay nhanh hơn, giật mình từ xa hơn
import { createOnline, Interp, num, lerp as nlerp, lerpAng as nlerpAng } from './net2p.js';
import { SPECIES, MEADOWS, POINTS, pickSpecies, caught, spooked } from './species.js';

const P = store('v1', { seen: {}, best: [0, 0, 0, 0], trips: 0, total: 0, meadow: 0 });
const fx = particles();
const TRIP = 90, DUEL = 60;
let S, scene = 'title', meadow = 0, bugs = [], time = 0, pts = [0, 0], log = [], nets = [], duel = false, sum = null, jpage = 0, bgc = null, bgKey = '', spawnT = 0, flowers = [];
const seenN = () => Object.keys(P.seen).length;
const netBonus = () => 1 + 0.1 * Math.min(3, Math.floor(seenN() / 8));
const nm = (o) => (Hub.lang() === 'en' ? o.en : o.vi);
const K = () => clamp(Math.min(S.W, S.H) / 440, 0.75, 1.4);

// ---------- hình bướm (vẽ sẵn nửa cánh phải) ----------
const sprites = {}; const U = 3;
function wingPaths(c, sh) {
  const fore = new Path2D(), hind = new Path2D();
  if (sh === 0) { fore.moveTo(2, -4); fore.bezierCurveTo(10, -30, 30, -32, 34, -24); fore.bezierCurveTo(32, -12, 22, -2, 4, 2); hind.moveTo(3, 2); hind.bezierCurveTo(22, 2, 26, 18, 18, 24); hind.lineTo(15, 42); hind.lineTo(11, 26); hind.bezierCurveTo(6, 22, 3, 14, 3, 2); }
  else if (sh === 1) { fore.moveTo(2, -4); fore.bezierCurveTo(6, -30, 32, -30, 30, -12); fore.bezierCurveTo(28, -2, 14, 2, 4, 2); hind.moveTo(3, 2); hind.bezierCurveTo(26, 0, 30, 22, 14, 26); hind.bezierCurveTo(6, 26, 3, 16, 3, 2); }
  else if (sh === 2) { fore.moveTo(2, -4); fore.bezierCurveTo(8, -24, 30, -34, 38, -28); fore.bezierCurveTo(34, -16, 20, -2, 4, 2); hind.moveTo(3, 2); hind.bezierCurveTo(18, 2, 22, 14, 14, 20); hind.bezierCurveTo(6, 20, 3, 12, 3, 2); }
  else { fore.moveTo(2, -6); fore.lineTo(36, -18); fore.bezierCurveTo(38, -8, 30, 2, 4, 4); hind.moveTo(3, 3); hind.bezierCurveTo(24, 4, 30, 18, 18, 24); hind.bezierCurveTo(8, 26, 3, 16, 3, 3); }
  return { fore, hind };
}
function sprite(i) {
  if (sprites[i]) return sprites[i]; const sp = SPECIES[i], cv = document.createElement('canvas'); cv.width = 44 * U; cv.height = 80 * U; const c = cv.getContext('2d'); c.scale(U, U); c.translate(2, 34);
  const { fore, hind } = wingPaths(c, sp.shape), r = rng(i * 31 + 7);
  for (const [p, k] of [[hind, 0], [fore, 1]]) {
    c.save(); const g = c.createLinearGradient(0, 0, 34, k ? -26 : 24); g.addColorStop(0, sp.c2); g.addColorStop(0.55, sp.c1); g.addColorStop(1, shadeSafe(sp.c1, 0.15)); c.fillStyle = g; c.fill(p); c.clip(p);
    c.strokeStyle = sp.c3; c.globalAlpha = 0.5; c.lineWidth = 0.7; for (let v = 0; v < 5; v++) { c.beginPath(); c.moveTo(3, k ? -2 : 3); c.quadraticCurveTo(14 + v * 3, (k ? -10 : 10) + v * 2, 30 - v * 3, (k ? -28 : 22) + v * (k ? 5 : -3)); c.stroke(); } c.globalAlpha = 1;
    if (sp.pat === 'spots') { for (let s = 0; s < 6; s++) { c.fillStyle = s % 2 ? '#ffffff' : sp.c3; c.beginPath(); c.arc(10 + r() * 22, (k ? -6 - r() * 18 : 6 + r() * 14), 1.5 + r() * 2, 0, 7); c.fill(); } }
    if (sp.pat === 'bands') { c.strokeStyle = sp.c3; c.lineWidth = 4; c.beginPath(); if (k) { c.moveTo(14, -30); c.lineTo(24, 0); } else { c.moveTo(4, 12); c.lineTo(26, 6); } c.stroke(); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.2; c.stroke(); }
    if (sp.pat === 'eyes') { const ex = k ? 22 : 14, ey = k ? -14 : 14, er = k ? 5 : 6; c.fillStyle = sp.c3; c.beginPath(); c.arc(ex, ey, er, 0, 7); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(ex, ey, er * 0.7, 0, 7); c.fill(); c.fillStyle = '#2a4aa0'; c.beginPath(); c.arc(ex, ey, er * 0.45, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(ex - 1, ey - 1, er * 0.18, 0, 7); c.fill(); }
    if (sp.pat === 'glow') { for (let s = 0; s < 10; s++) { c.fillStyle = 'rgba(255,255,255,' + (0.4 + r() * 0.5) + ')'; c.beginPath(); c.arc(6 + r() * 28, (k ? -4 - r() * 24 : 4 + r() * 18), 0.6 + r() * 1.4, 0, 7); c.fill(); } const g2 = c.createRadialGradient(18, k ? -14 : 12, 1, 18, k ? -14 : 12, 16); g2.addColorStop(0, 'rgba(255,255,255,.5)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g2; c.fillRect(0, -34, 44, 80); }
    // viền tối
    c.restore(); c.strokeStyle = sp.c3; c.lineWidth = sp.shape === 3 ? 1.2 : 2; c.stroke(p);
    if (sp.shape !== 3) { c.save(); c.clip(p); c.fillStyle = sp.c3; for (let s = 0; s < 5; s++) { c.beginPath(); c.arc(k ? 30 - s * 3 : 20 - s * 3, k ? -26 + s * 5 : 22 - s * 2, 1.1, 0, 7); c.fillStyle = '#ffffff'; c.fill(); } c.restore(); }
  }
  return (sprites[i] = cv);
}
function shadeSafe(c, a) { return c[0] === '#' ? shade(c, a) : c; }
function drawBug(ctx, i, x, y, ang, flap, s, alpha = 1) {
  const sp = SPECIES[i], spr = sprite(i), open = 0.18 + 0.82 * Math.abs(Math.cos(flap)); ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = alpha; const z = s * sp.size;
  if (sp.pat === 'glow') { ctx.shadowColor = sp.c1; ctx.shadowBlur = 14; }
  for (const m of [1, -1]) { ctx.save(); ctx.scale(m * open, 1); ctx.drawImage(spr, -2 * z, -34 * z, 44 * z, 80 * z); ctx.restore(); }
  ctx.shadowBlur = 0; ctx.fillStyle = '#2a1e1a'; ctx.beginPath(); ctx.ellipse(0, 4 * z, 2.4 * z, 13 * z, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(0, -9 * z, 3 * z, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2a1e1a'; ctx.lineWidth = 1 * z; ctx.beginPath(); ctx.moveTo(-1 * z, -11 * z); ctx.quadraticCurveTo(-5 * z, -20 * z, -8 * z, -22 * z); ctx.moveTo(1 * z, -11 * z); ctx.quadraticCurveTo(5 * z, -20 * z, 8 * z, -22 * z); ctx.stroke();
  if (sp.shape !== 3) { ctx.fillStyle = '#2a1e1a'; ctx.beginPath(); ctx.arc(-8 * z, -22 * z, 1.4 * z, 0, 7); ctx.arc(8 * z, -22 * z, 1.4 * z, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ---------- phông cảnh ----------
function background(ctx, W, H) {
  const key = meadow + ':' + W + 'x' + H + ':' + S.dpr; if (bgKey !== key) { bgKey = key; bgc = document.createElement('canvas'); bgc.width = Math.round(W * S.dpr); bgc.height = Math.round(H * S.dpr); const c = bgc.getContext('2d'); c.scale(S.dpr, S.dpr); paintBg(c, W, H); }
  ctx.drawImage(bgc, 0, 0, W, H);
  if (meadow === 3) { for (let i = 0; i < 24; i++) { const x = (i * 97.3 + Math.sin(S.t * 0.6 + i) * 40) % W, y = H * 0.35 + ((i * 53.1 + Math.cos(S.t * 0.5 + i * 2) * 30) % (H * 0.6)), a = 0.4 + 0.6 * Math.max(0, Math.sin(S.t * 2 + i * 1.7)); ctx.fillStyle = 'rgba(220,255,140,' + a + ')'; ctx.shadowColor = '#dfff8a'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); } ctx.shadowBlur = 0; }
  // cỏ lay
  ctx.strokeStyle = meadow === 3 ? 'rgba(60,110,90,.5)' : meadow === 2 ? 'rgba(150,100,40,.45)' : 'rgba(60,140,60,.5)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < W / 9; i++) { const x = i * 9 + (i * 37) % 7, h = 14 + (i * 13) % 18, sw = Math.sin(S.t * 1.6 + i * 0.4) * 5; ctx.beginPath(); ctx.moveTo(x, H); ctx.quadraticCurveTo(x + sw * 0.5, H - h * 0.6, x + sw, H - h); ctx.stroke(); }
}
function paintBg(c, W, H) {
  const pal = [['#bfe6ff', '#e8f8ff', '#9ad86a', '#5ab04a'], ['#8ad0ff', '#d8f4ff', '#7ac85a', '#3a9a4a'], ['#ffd9a8', '#fff0dc', '#d9a050', '#a86a2a'], ['#0a1430', '#1a2a5a', '#1a3a3a', '#0a2020']][meadow];
  const g = c.createLinearGradient(0, 0, 0, H * 0.55); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const r = rng(meadow * 99 + 3);
  if (meadow === 3) { for (let i = 0; i < 120; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.7) + ')'; c.fillRect(r() * W, r() * H * 0.5, 1.5, 1.5); } c.fillStyle = '#fff8d8'; c.shadowColor = '#fff8d8'; c.shadowBlur = 30; c.beginPath(); c.arc(W * 0.8, H * 0.22, 30, 0, 7); c.fill(); c.shadowBlur = 0; }
  else { c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 5; i++) { const x = r() * W, y = 30 + r() * H * 0.2; c.beginPath(); c.ellipse(x, y, 60, 16, 0, 0, 7); c.ellipse(x + 36, y - 10, 36, 16, 0, 0, 7); c.fill(); } }
  // đồi
  for (let k = 0; k < 3; k++) { c.fillStyle = shade(pal[2], -k * 0.12 + 0.12); c.beginPath(); c.moveTo(0, H); const y0 = H * (0.42 + k * 0.12); c.lineTo(0, y0); for (let x = 0; x <= W; x += 20) c.lineTo(x, y0 + Math.sin(x * 0.006 + k * 2 + meadow) * 30 * (1 + k * 0.3)); c.lineTo(W, H); c.fill(); }
  if (meadow === 1) { c.fillStyle = 'rgba(120,200,255,.7)'; c.beginPath(); c.moveTo(0, H * 0.7); c.bezierCurveTo(W * 0.3, H * 0.62, W * 0.6, H * 0.82, W, H * 0.72); c.lineTo(W, H * 0.8); c.bezierCurveTo(W * 0.6, H * 0.9, W * 0.3, H * 0.7, 0, H * 0.78); c.fill(); }
  if (meadow === 2) { for (let i = 0; i < 7; i++) { const x = r() * W, y = H * 0.5 + r() * H * 0.1, h = 80 + r() * 80; c.fillStyle = '#6a3a1a'; c.fillRect(x - 5, y - h * 0.3, 10, h * 0.5); c.fillStyle = ['#e86a2a', '#ffb33a', '#c83a1a'][i % 3]; c.beginPath(); c.arc(x, y - h * 0.4, h * 0.28, 0, 7); c.arc(x - h * 0.18, y - h * 0.3, h * 0.2, 0, 7); c.arc(x + h * 0.18, y - h * 0.3, h * 0.2, 0, 7); c.fill(); } }
  // hoa
  flowers = []; const cols = [['#ff6fb5', '#ffd23f', '#ffffff', '#c86ad8'], ['#ffffff', '#7ad0ff', '#ffd23f', '#ff8a5a'], ['#ffb33a', '#c83a1a', '#ffe9a0', '#a86a3a'], ['#f0f8ff', '#a0ffd8', '#c8b0ff', '#ffe0f0']][meadow];
  for (let i = 0; i < 40; i++) { const x = r() * W, y = H * 0.55 + r() * H * 0.42, s = 4 + (y / H) * 7, col = cols[i % 4];
    c.strokeStyle = meadow === 3 ? '#2a5a4a' : '#3a8a3a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y + s * 3); c.lineTo(x, y); c.stroke();
    if (meadow === 3) { c.shadowColor = col; c.shadowBlur = 10; } c.fillStyle = col; for (let p = 0; p < 5; p++) { const a = p * 1.2566; c.beginPath(); c.ellipse(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7, s * 0.6, s * 0.4, a, 0, 7); c.fill(); } c.shadowBlur = 0; c.fillStyle = '#ffc23a'; c.beginPath(); c.arc(x, y, s * 0.35, 0, 7); c.fill(); flowers.push({ x, y }); }
}

// ---------- bướm ----------
function spawnBug(initial) {
  const i = pickSpecies(meadow), sp = SPECIES[i], W = S.W, H = S.H, side = Math.random() < 0.5; const x = initial ? 40 + Math.random() * (W - 80) : side ? -30 : W + 30, y = 100 + Math.random() * (H * 0.7 - 60);
  bugs.push({ id: ++bugId, i, x, y, vx: 0, vy: 0, ang: Math.random() * 6.28, heading: side ? 0 : Math.PI, flap: Math.random() * 6, st: 'fly', t: 0, life: 22 + Math.random() * 18, perch: null, flee: 0, seed: Math.random() * 100 });
  if (sp.rar === 4) { snd.tone(1760, 0.5, { type: 'sine', vol: 0.08 }); snd.tone(2349, 0.6, { type: 'sine', vol: 0.06, at: 0.12 }); Hub.toast(T('✨ Một loài huyền thoại xuất hiện!', '✨ A legendary butterfly appeared!'), 1800); }
}
function updateBugs(dt) {
  const W = S.W, H = S.H, k = K(), top = 60 + Hub.safe.t;
  for (const b of bugs) { const sp = SPECIES[b.i]; b.t += dt;
    if (b.st === 'caught') { b.ct += dt; continue; }
    b.flap += dt * (b.st === 'perch' ? 3 : 16 + sp.speed * 6);
    if (b.st === 'perch') { b.pt -= dt; b.x = b.perch.x; b.y = b.perch.y - 4; b.ang = Math.sin(b.t * 0.7) * 0.25; if (b.pt <= 0) { b.st = 'fly'; b.heading = -Math.PI / 2 + (Math.random() - 0.5); } }
    else { b.flee = Math.max(0, b.flee - dt); const n = Math.sin(b.t * 1.3 + b.seed) + Math.sin(b.t * 2.9 + b.seed * 2) * 0.6; b.heading += n * dt * 2.2;
      if (b.t > b.life) b.st = 'leave';
      if (b.st === 'fly') { if (b.x < 30) b.heading = lerpAng(b.heading, 0, dt * 2); if (b.x > W - 30) b.heading = lerpAng(b.heading, Math.PI, dt * 2); if (b.y < top + 20) b.heading = lerpAng(b.heading, Math.PI / 2, dt * 2); if (b.y > H - 40) b.heading = lerpAng(b.heading, -Math.PI / 2, dt * 2);
        if (!b.flee && Math.random() < dt * 0.12 && flowers.length) { const f = flowers[Math.floor(Math.random() * flowers.length)]; b.target = f; }
        if (b.target) { const dx = b.target.x - b.x, dy = b.target.y - b.y, d = Math.hypot(dx, dy); b.heading = lerpAng(b.heading, Math.atan2(dy, dx), dt * 3); if (d < 10) { b.st = 'perch'; b.perch = b.target; b.target = null; b.pt = 2 + Math.random() * 3; } } }
      const spd = (46 + 30 * sp.speed) * k * (b.flee ? 3.2 : 1) * (0.7 + 0.3 * DF.d.n); b.vx = lerp(b.vx, Math.cos(b.heading) * spd, dt * 3); b.vy = lerp(b.vy, Math.sin(b.heading) * spd, dt * 3) ;
      b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(b.flap * 0.5) * 18 * dt * k; b.ang = lerpAng(b.ang, Math.atan2(b.vy, b.vx) + Math.PI / 2, dt * 6);
      if (sp.rar >= 3 && Math.random() < dt * 20) fx.burst(b.x, b.y, [sp.rar === 4 ? '#ffffff' : sp.c1], 1, 20, { life: 0.6, r: 1.6, g: 10 }); }
    // giật mình
    for (const N of nets) if (N.on && b.st !== 'caught') { const d = Math.hypot(N.x - b.x, N.y - b.y); if (spooked(d * Math.sqrt(DF.d.tol), N.spd, sp.skit) && !b.flee) { b.flee = 0.9; b.st = 'fly'; b.target = null; b.heading = Math.atan2(b.y - N.y, b.x - N.x) + (Math.random() - 0.5) * 0.6; snd.tone(1200, 0.05, { type: 'triangle', vol: 0.04, slide: 1800 }); } } }
  bugs = bugs.filter((b) => !(b.st === 'leave' && (b.x < -60 || b.x > W + 60 || b.y < -60 || b.y > H + 60)) && !(b.st === 'caught' && b.ct > 0.9));
}
function lerpAng(a, b, t) { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * Math.min(1, t); }

// ---------- vợt ----------
function mkNet(id, col) { return { id, x: S.W / 2, y: S.H / 2, px: 0, py: 0, spd: 0, on: false, sw: 0, cd: 0, col }; }
function swoop(N) {
  if (N.cd > 0 || scene !== 'trip' || sum) return;
  if (online && !NET.host) { if (N.id !== NET.me) return; N.sw = 0.001; N.cd = 0.4; snd.noise(0.18, { vol: 0.09, freq: 1400, ftype: 'bandpass', q: 0.6 }); NET.send({ t: 'sw', x: +(N.x / S.W).toFixed(4), y: +(N.y / S.H).toFixed(4) }); return; } N.sw = 0.001; N.cd = 0.4; snd.noise(0.18, { vol: 0.09, freq: 1400, ftype: 'bandpass', q: 0.6 });
  const R = 40 * K() * (online ? 1.1 * (N.id !== NET.me ? 1.12 : 1) : netBonus()); let got = 0;
  for (const b of bugs) if (b.st !== 'caught' && caught(b.x - N.x, b.y - N.y, R, SPECIES[b.i].size * K())) { b.st = 'caught'; b.ct = 0; b.net = N; got++; catchBug(b, N); }
  if (got >= 2) Hub.unlock('combo'); if (!got) { N.cd = 0.6; }
}
function catchBug(b, N) {
  if (online && NET.host) NET.send({ t: 'c', id: b.id, w: N.id, i: b.i });
  const sp = SPECIES[b.i], p = POINTS[sp.rar], mine = !online || N.id === NET.me, isNew = mine && !P.seen[b.i]; if (mine) { P.seen[b.i] = (P.seen[b.i] || 0) + 1; P.total++; } if (!online || NET.host) pts[N.id] += p; log.push({ i: b.i, isNew, who: N.id });
  fx.text(N.x, N.y - 40, '+' + p + (isNew ? T(' MỚI!', ' NEW!') : ''), isNew ? '#ffd23f' : '#ffffff', isNew ? 22 : 18); fx.burst(N.x, N.y, [sp.c1, sp.c2, '#ffffff'], 16, 160, { shape: 'petal', g: 40, life: 0.9 });
  const base = [784, 988, 1175, 1568][sp.rar - 1]; snd.tone(base, 0.18, { type: 'triangle', vol: 0.12 }); snd.tone(base * 1.5, 0.3, { type: 'sine', vol: 0.1, at: 0.08 }); if (isNew) snd.tone(base * 2, 0.4, { type: 'sine', vol: 0.08, at: 0.18 });
  if (!mine) { P.$save(); return; }
  Hub.vibrate && Hub.vibrate(12); Hub.unlock('first'); if (sp.rar === 4) Hub.unlock('legend'); if (meadow === 3) Hub.unlock('night'); const n = seenN(); if (n >= 10) Hub.unlock('new10'); if (n >= SPECIES.length) Hub.unlock('all');
  if (pts[N.id] >= 500 && !duel) Hub.unlock('score500'); P.$save();
}
function drawNet(ctx, N) {
  if (!N.on && N.sw <= 0) return; const R = 40 * K() * (online ? 1.1 : netBonus()), sw = N.sw > 0 ? Math.sin(N.sw / 0.3 * Math.PI) : 0, r = R * (1 - sw * 0.15);
  ctx.save(); ctx.translate(N.x, N.y); ctx.rotate(-0.3 + sw * 0.8);
  ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(r * 0.7, r * 0.7); ctx.lineTo(r * 2.6, r * 2.6); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; for (let i = -r; i < r; i += 7) { ctx.beginPath(); ctx.moveTo(i, -r); ctx.lineTo(i + r, r); ctx.moveTo(i, r); ctx.lineTo(i + r, -r); ctx.stroke(); } ctx.restore();
  ctx.strokeStyle = N.col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.restore();
}

// ---------- chuyến đi ----------
function startTrip(m, isDuel, isOnline) {
  online = !!isOnline; netBugs.clear(); netCaught.clear();
  meadow = m; P.meadow = m; duel = !!isDuel; bugs = []; time = 0; pts = [0, 0]; log = []; sum = null; nets = [mkNet(0, '#ff6fb5')]; if (duel) nets.push(mkNet(1, '#4d9fd6')); own.clear(); bgKey = '';
  scene = 'trip'; Hub.started(); spawnT = 0; if (!online || NET.host) setTimeout(() => { if (scene === 'trip' && !bugs.length) for (let i = 0; i < 6; i++) spawnBug(true); }, 0); if (duel) Hub.unlock('duel');
}
function endTrip() {
  if (sum) return;
  if (online) { sum = { online: 1 }; nets.forEach((N) => (N.on = false)); if (NET.host) NET.finish({ win: pts[0] === pts[1] ? -1 : pts[0] > pts[1] ? 0 : 1, lines: [pts[0] + ' – ' + pts[1] + T(' điểm', ' points'), T('Bắt được: ', 'Caught: ') + log.filter((l) => l.who === 0).length + ' – ' + log.filter((l) => l.who === 1).length] }); P.$save(); return; } P.trips++; const best = P.best[meadow]; if (!duel && pts[0] > best) P.best[meadow] = pts[0]; P.$save();
  Hub.saveScore(seenN(), { mode: 'journal' }); if (!duel) Hub.saveScore(pts[0], { mode: 'trip' });
  sum = { t0: S.t, newBest: !duel && pts[0] > best }; snd.fanfare(); nets.forEach((N) => (N.on = false));
}
function tripScreen(ctx, W, H) {
  background(ctx, W, H); const k = K(), sa = Hub.safe;
  // bóng
  for (const b of bugs) if (b.st !== 'caught') { ctx.fillStyle = meadow === 3 ? 'rgba(0,0,0,.25)' : 'rgba(0,50,0,.12)'; ctx.beginPath(); ctx.ellipse(b.x + 6, b.y + 30 * k, 10 * k * SPECIES[b.i].size, 3 * k, 0, 0, 7); ctx.fill(); }
  for (const b of bugs) { if (b.st === 'caught') { const q = easeOut(b.ct / 0.9), tx = duel ? (b.net.id ? W - 40 : 40) : W - 40 - sa.r, ty = 28 + sa.t; drawBug(ctx, b.i, lerp(b.net.x, tx, q), lerp(b.net.y, ty, q), b.ct * 8, b.ct * 30, k * (1 - q * 0.7), 1 - q * 0.3); } else drawBug(ctx, b.i, b.x, b.y, b.ang, b.flap, k); }
  nets.forEach((N) => drawNet(ctx, N));
  // HUD
  ctx.fillStyle = meadow === 3 ? 'rgba(10,20,50,.7)' : 'rgba(30,80,40,.62)'; ctx.fillRect(0, 0, W, 52 + sa.t);
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#ffffff', ink: '#2a5a3a', icon: IC.back, r: 22, flat: true }))) back();
  const lim = duel ? DUEL : TRIP, left = Math.max(0, lim - time);
  if (online) { txt(ctx, NET.realName(0) + ' ' + pts[0], 62 + sa.l, 26 + sa.t, 18, '#ffb3d6', 'left', 900, W * 0.36 - 62); txt(ctx, pts[1] + ' ' + NET.realName(1), W - 14 - sa.r, 26 + sa.t, 18, '#9ad0ff', 'right', 900, W * 0.36 - 14); txt(ctx, Math.ceil(left) + 's', W / 2, 26 + sa.t, 18, '#fff', 'center', 900); }
  else if (duel) { txt(ctx, T('Hồng ', 'Pink ') + pts[0], 62 + sa.l, 26 + sa.t, 18, '#ffb3d6', 'left', 900); txt(ctx, pts[1] + T(' Lam', ' Blue'), W - 14 - sa.r, 26 + sa.t, 18, '#9ad0ff', 'right', 900); txt(ctx, Math.ceil(left) + 's', W / 2, 26 + sa.t, 18, '#fff', 'center', 900); }
  else { txt(ctx, nm(MEADOWS[meadow]), 62 + sa.l, 18 + sa.t, 14, '#fff', 'left', 900, W * 0.4); txt(ctx, pts[0] + T(' điểm', ' pts') + ' · ' + Math.ceil(left) + 's', 62 + sa.l, 37 + sa.t, 13, '#e0ffd0', 'left', 800); txt(ctx, '📖 ' + seenN() + '/' + SPECIES.length, W - 50 - sa.r, 26 + sa.t, 14, '#fff', 'right', 900); }
  if (time < 3 && (!duel || online)) { ctx.globalAlpha = clamp(3 - time, 0, 1); txt(ctx, Hub.isTouch ? T('Chạm giữ để cầm vợt, rê thật chậm, thả tay để chụp', 'Hold to raise the net, move slowly, release to swoop') : T('Rê chuột thật chậm tới gần bướm, bấm để chụp', 'Move the mouse slowly near a butterfly, click to swoop'), W / 2, H - 40 - sa.b, 14, meadow === 3 ? '#fff' : '#1a4a2a', 'center', 900, W - 30); ctx.globalAlpha = 1; }
  if (duel && !online && time < 3) { ctx.globalAlpha = clamp(3 - time, 0, 1); txt(ctx, T('Hai người chạm hai bên màn hình · bàn phím: chuột = Hồng, phím mũi tên + Enter = Lam', 'Two players touch either side · keyboard: mouse = Pink, arrows + Enter = Blue'), W / 2, H - 40 - sa.b, 13, '#1a4a2a', 'center', 900, W - 30); ctx.globalAlpha = 1; }
  if (sum && !sum.online) sumPanel(ctx, W, H);
}
function sumPanel(ctx, W, H) {
  ctx.fillStyle = 'rgba(10,30,20,.45)'; ctx.fillRect(0, 0, W, H);
  S.fit(360, 420, (c, w, h) => {
    rr(c, 0, 0, w, h, 26); c.fillStyle = '#fbfff4'; c.fill(); c.strokeStyle = '#7bd389'; c.lineWidth = 3; c.stroke();
    if (duel) { const win = pts[0] === pts[1] ? -1 : pts[0] > pts[1] ? 0 : 1; txt(c, win < 0 ? T('Hòa!', 'Draw!') : (win ? T('Lam', 'Blue') : T('Hồng', 'Pink')) + T(' thắng!', ' wins!'), w / 2, 40, 26, win === 1 ? '#1a6ab0' : '#c0306a', 'center', 900); txt(c, pts[0] + ' – ' + pts[1], w / 2, 80, 22, '#2a4a3a', 'center', 900); }
    else { txt(c, T('Hết chuyến!', 'Trip over!'), w / 2, 36, 24, '#2a6a3a', 'center', 900); txt(c, pts[0] + T(' điểm', ' points'), w / 2, 74, 26, '#3a9a4a', 'center', 900); txt(c, sum.newBest ? T('Kỷ lục mới!', 'New best!') : T('Kỷ lục ', 'Best ') + P.best[meadow], w / 2, 102, 13, sum.newBest ? '#c0306a' : '#5a7a5a', 'center', 800); }
    // bướm bắt được
    const ids = [...new Set(log.map((l) => l.i))], cols = 5, cw = (w - 30) / cols; ids.slice(0, 15).forEach((i, n) => { const x = 15 + (n % cols) * cw + cw / 2, y = 150 + Math.floor(n / cols) * 66; drawBug(c, i, x, y, 0, 0, 0.7); const cnt = log.filter((l) => l.i === i).length, nw = log.some((l) => l.i === i && l.isNew); txt(c, (nw ? '★ ' : '') + '×' + cnt, x, y + 28, 11, nw ? '#c98a00' : '#4a6a4a', 'center', 900); });
    if (!ids.length) txt(c, T('Chưa bắt được con nào – rón rén hơn nhé!', 'Nothing caught – sneak up slower!'), w / 2, 180, 13, '#5a7a5a', 'center', 700, w - 30);
    const bw = (w - 44) / 2;
    if (S.button('sAgain', 16, h - 66, bw, 48, pill(T('Đi tiếp', 'Again'), { color: '#3a9a4a', icon: IC.redo, size: 14 }))) startTrip(meadow, duel);
    if (S.button('sBook', 28 + bw, h - 66, bw, 48, pill(T('Sổ tay', 'Journal'), { color: '#c98a00', icon: IC.book, size: 14 }))) { scene = 'book'; sum = null; jpage = meadow; }
  });
}
// ---------- sổ tay & tiêu đề ----------
function bookScreen(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f6eed8'); g.addColorStop(1, '#e8dcb8'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); const sa = Hub.safe;
  ctx.strokeStyle = 'rgba(120,90,40,.12)'; for (let y = 70; y < H; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  if (S.button('back', 8 + sa.l + mbX(), 4 + sa.t, 44, 44, pill('', { color: '#8a6a3a', icon: IC.back, r: 22 }))) back();
  txt(ctx, T('Sổ tay bươm bướm', 'Butterfly journal') + ' · ' + seenN() + '/' + SPECIES.length, 62 + sa.l, 26 + sa.t, 17, '#5a3a1a', 'left', 900, W - 80);
  const tw = Math.min(140, (W - 24) / 4 - 6); MEADOWS.forEach((M, m) => { const x = W / 2 - (tw + 6) * 2 + m * (tw + 6) + 3, open = seenN() >= M.need; if (S.button('jt' + m, x, 56 + sa.t, tw, 40, pill(open ? nm(M) : '🔒 ' + M.need, { color: jpage === m ? '#8a6a3a' : '#c8b088', size: 11 }))) jpage = m; });
  const list = SPECIES.map((s, i) => [s, i]).filter(([s]) => s.m === jpage), land = W > H, cols = land ? 4 : 2, gw = Math.min(W - 24, land ? 900 : 480), cw = gw / cols, top = 104 + sa.t, chh = Math.min(170, (H - top - sa.b - 10) / Math.ceil(list.length / cols)), gx = W / 2 - gw / 2;
  list.forEach(([sp, i], n) => { const x = gx + (n % cols) * cw, y = top + Math.floor(n / cols) * chh, seen = P.seen[i];
    rr(ctx, x + 4, y + 4, cw - 8, chh - 8, 14); ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.fill(); ctx.strokeStyle = sp.rar === 4 ? '#e0a020' : 'rgba(120,90,40,.25)'; ctx.lineWidth = sp.rar === 4 ? 2.5 : 1.5; ctx.stroke();
    const s = Math.min(1.1, chh / 120); if (seen) drawBug(ctx, i, x + cw / 2, y + chh * 0.42, 0, 0.3 + Math.sin(S.t * 2 + n) * 0.3, s); else { ctx.save(); ctx.filter = 'brightness(0)'; ctx.globalAlpha = 0.18; drawBug(ctx, i, x + cw / 2, y + chh * 0.42, 0, 0, s); ctx.restore(); }
    txt(ctx, seen ? nm(sp) : '???', x + cw / 2, y + chh - 32, 12, '#4a2a0a', 'center', 900, cw - 14); for (let q = 0; q < sp.rar; q++) star(ctx, x + cw / 2 - (sp.rar - 1) * 7 + q * 14, y + chh - 15, 5.5, '#e0a020'); if (seen) txt(ctx, '×' + seen, x + cw - 14, y + 18, 11, '#8a6a3a', 'right', 800); });
}
let titleBugs = null;
function titleScreen(ctx, W, H) {
  const keepM = meadow; meadow = 0; background(ctx, W, H); const sa = Hub.safe, land = W > H * 1.1, k = K();
  if (!titleBugs) titleBugs = [0, 6, 13, 21, 29, 3].map((i, n) => ({ i, n }));
  titleBugs.forEach((b) => { const t = S.t * 0.4 + b.n * 1.05, x = W / 2 + Math.cos(t) * W * 0.36 + Math.sin(t * 2.3) * 20, y = H * 0.42 + Math.sin(t * 1.3) * H * 0.18; drawBug(ctx, b.i, x, y, Math.cos(t * 1.3) * 0.5 + (Math.cos(t) > 0 ? 0.3 : -0.3), S.t * 14 + b.n, k * 1.1); });
  const cx = land ? W * 0.5 : W / 2; ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 16; txt(ctx, T('Đồng Cỏ Bươm Bướm', 'Butterfly Meadow'), cx, (land ? H * 0.16 : 54) + sa.t, Math.min(40, W * 0.085), '#2a6a3a', 'center', 900); ctx.restore();
  txt(ctx, T('Rón rén – chụp vợt – ghi sổ 30 loài', 'Sneak up, swoop the net, fill a 30-species journal'), cx, (land ? H * 0.16 + 32 : 88) + sa.t, 13, '#3a6a4a', 'center', 800, W - 30);
  const bw = Math.min(170, (W - 40) / 2 - 6), mx = land ? W / 2 - (bw * 4 + 18) / 2 : W / 2 - bw - 4; let y = land ? H * 0.62 : H * 0.6;
  MEADOWS.forEach((M, m) => { const open = seenN() >= M.need, x = land ? mx + m * (bw + 6) : mx + (m % 2) * (bw + 8), yy = land ? y : y + Math.floor(m / 2) * 66;
    if (S.button('m' + m, x, yy, bw, 58, (c, X, Y, w, h, s) => { const cols = ['#7bd389', '#4d9fd6', '#e8902a', '#3a3a8a']; pill('', { color: open ? cols[m] : '#aab' })(c, X, Y, w, h, s); txt(c, open ? nm(M) : '🔒 ' + M.need + T(' loài', ' species'), X + w / 2, Y + h * 0.38, 13.5, '#fff', 'center', 900, w - 10); txt(c, open ? T('Kỷ lục ', 'Best ') + P.best[m] : '', X + w / 2, Y + h * 0.72, 11, 'rgba(255,255,255,.85)', 'center', 700); })) { if (open) startTrip(m, false); else { snd.bad(); Hub.toast(T('Ghi được ' + M.need + ' loài để mở', 'Record ' + M.need + ' species to unlock')); } } });
  y += land ? 70 : 140; const b2 = Math.min(170, (W - 40) / 2 - 6);
  if (y + 98 <= H - (Hub.safe.b || 0)) DF.row(S, W / 2 - b2 - 4, y + 58, b2 * 2 + 8, 36); else DF.row(S, W - Math.min(300, W * 0.36) - 10 - (Hub.safe.r || 0), 8 + (Hub.safe.t || 0), Math.min(300, W * 0.36), 32);
  if (S.button('book', W / 2 - b2 - 4, y, b2, 50, pill(T('Sổ tay ', 'Journal ') + seenN() + '/' + SPECIES.length, { color: '#c98a00', icon: IC.book, size: 14 }))) { scene = 'book'; jpage = 0; }
  if (S.button('duel', W / 2 + 4, y, NET.supported ? b2 * 0.58 : b2, 50, pill(T('Đua 2 người', '2 players'), { color: '#ff6fb5', size: 14 }))) startTrip(Math.max(0, MEADOWS.map((M) => seenN() >= M.need).lastIndexOf(true)), true);
  if (NET.supported && S.button('online', W / 2 + 8 + b2 * 0.58, y, b2 * 0.42 - 4, 50, pill('🌐 Online', { color: '#4d9fd6', size: 13 }))) NET.open();
  meadow = keepM;
}
function back() { if (online && NET.active && scene === 'trip') { NET.leave(); return; } online = false; sum = null; if (scene === 'trip' || scene === 'book') { scene = 'title'; bgKey = ''; } else scene = 'title'; }

// ---------- nhập liệu ----------
const own = new Map(); const keys = {};
function netFor(e, x) { if (online) return nets[NET.me]; if (!duel) return nets[0]; if (own.has(e.pointerId)) return nets[own.get(e.pointerId)]; const i = Hub.isTouch ? (x > S.W / 2 ? 1 : 0) : 0; own.set(e.pointerId, i); return nets[i]; }
const OFF = () => (Hub.isTouch ? 58 : 0);
S = app({
  update(dt) { fx.update(dt);
    if (scene !== 'trip' || !nets.length) return;
    if (online && !NET.host) { netGuest(dt); return; }
    if (online && NET.frozen) return;
    if (!sum) { time += dt; if (time >= (duel ? DUEL : TRIP)) endTrip(); }
    // vợt bàn phím (người 2 / chơi bằng phím)
    const kn = online ? nets[NET.me] : duel ? nets[1] : nets[0], kx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ky = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0); if (kx || ky) { kn.on = true; kn.x = clamp(kn.x + kx * 220 * dt * (keys.ShiftLeft ? 0.4 : 1), 0, S.W); kn.y = clamp(kn.y + ky * 220 * dt * (keys.ShiftLeft ? 0.4 : 1), 60, S.H); }
    for (const N of nets) { const d = Math.hypot(N.x - N.px, N.y - N.py) / Math.max(dt, 1e-3); N.spd = lerp(N.spd, d, Math.min(1, dt * 12)); N.px = N.x; N.py = N.y; N.cd = Math.max(0, N.cd - dt); if (N.sw > 0) { N.sw += dt; if (N.sw > 0.3) N.sw = 0; } }
    if (!sum) { spawnT -= dt; if (spawnT <= 0) { const live = bugs.filter((b) => b.st !== 'caught' && b.st !== 'leave').length; if (live < (duel ? 9 : 7)) spawnBug(false); spawnT = 1.2 + Math.random() * 1.5; } }
    updateBugs(dt); if (online) netHost(dt); },
  render(ctx, W, H) { if (scene === 'title') titleScreen(ctx, W, H); else if (scene === 'trip') tripScreen(ctx, W, H); else if (scene === 'book') bookScreen(ctx, W, H); fx.draw(ctx); },
  down(x, y, e) { if (scene !== 'trip' || sum) return; const N = netFor(e, x); N.on = true; N.x = x; N.y = y - OFF(); N.px = N.x; N.py = N.y; N.spd = 0; if (!Hub.isTouch) swoop(N); },
  move(x, y, held, e) { if (scene !== 'trip' || sum) return; if (!Hub.isTouch) { const N = online ? nets[NET.me] : nets[0]; N.on = true; N.x = x; N.y = y; return; } if (held) { const N = netFor(e, x); N.x = x; N.y = y - OFF(); } },
  up(x, y, e) { if (scene !== 'trip' || sum) return; if (Hub.isTouch) { const N = netFor(e, x); swoop(N); N.on = false; own.delete(e.pointerId); } },
  key(code) { keys[code] = true; if (code === 'Escape') { back(); return; } if (scene === 'title' && code === 'Enter') S.press('m0'); if (scene === 'trip') { if (sum) { if (code === 'Enter') S.press('sAgain'); return; } if (code === 'Enter' || code === 'Space') swoop(online ? nets[NET.me] : duel ? nets[1] : nets[0]); } },
  keyup(code) { keys[code] = false; }
});
Hub.onBack(() => { if (scene !== 'title') { back(); return true; } });
Hub.on('restart', () => { if (online) { if (NET.playing) Hub.toast(T('Đang đua online – không chơi lại giữa chừng được', 'Online race in progress'), 1500); return; } if (scene === 'trip') startTrip(meadow, duel); });
// ---------- [w25] Online: chủ phòng chạy đồng cỏ (bướm, điểm, giờ), khách gửi vị trí vợt (toạ độ chuẩn hoá 0..1 nên máy nào cũng khớp) ----------
// Vợt của mình luôn vẽ ngay tại chỗ (không trễ); bướm của khách nội suy theo ảnh chụp ~20 lần/giây. Bướm bắt được ghi vào sổ tay của chính người bắt.
let online = false, bugId = 0, snapT = 0, netNT = 0;
const netBugs = new Interp(), netCaught = new Set();
const NET = createOnline({
  title: T('Đồng Cỏ Bươm Bướm', 'Butterfly Meadow'), kind: 'rt', colors: ['#ff6fb5', '#4d9fd6'], hud: { pos: 'bottom', off: 4 },
  hint: T('Cùng một đồng cỏ, 60 giây: rón rén bắt nhiều bướm hơn bạn! Bướm bắt được ghi vào sổ tay của bạn.', 'Same meadow, 60 seconds: sneak up and catch more than your friend! Catches go into your own journal.'),
  onEnter: () => { if (scene === 'trip') { online = false; sum = null; scene = 'title'; bgKey = ''; } },
  onStart: (m) => { const open = MEADOWS.map((M) => seenN() >= M.need); startTrip(NET.host ? Math.max(0, open.lastIndexOf(true)) : 0, true, true); if (NET.host) NET.send({ t: 'm', m: meadow }); time = 0; },
  onMsg: (d) => {
    if (!online || scene !== 'trip') return;
    if (NET.host) {
      const N = nets[NET.them]; if (!N) return;
      if (d.t === 'n') { N.x = num(d.x, 0, 1) * S.W; N.y = num(d.y, 0, 1) * S.H; N.on = !!d.on; }
      else if (d.t === 'sw') { N.x = num(d.x, 0, 1) * S.W; N.y = num(d.y, 0, 1) * S.H; swoop(N); }
    } else {
      if (d.t === 'm') { const m = d.m | 0; if (m !== meadow && m >= 0 && m < MEADOWS.length) { meadow = m; P.meadow = m; bgKey = ''; } }
      else if (d.t === 's') netBugs.push(+d.at || 0, d);
      else if (d.t === 'c') { const sn = netBugs.latest, row = sn && sn.b && sn.b.find((r) => r[0] === d.id), N = nets[d.w ? 1 : 0]; netCaught.add(d.id); const b = { id: d.id, i: num(d.i, 0, SPECIES.length - 1) | 0, x: row ? row[2] * S.W : N.x, y: row ? row[3] * S.H : N.y, st: 'caught', ct: 0, net: N, ang: 0, flap: 0 }; bugs.push(b); catchBug(b, N); }
    }
  },
  onEnd: () => { if (scene === 'trip') { sum = sum || { online: 1 }; nets.forEach((N) => (N.on = false)); } },
  onOppGone: () => { if (scene === 'trip') { sum = { online: 1 }; } },
  onExit: () => { online = false; sum = null; scene = 'title'; bgKey = ''; }
});
function netHost(dt) {
  const me = nets[NET.me]; snapT -= dt;
  if (snapT <= 0) { snapT = 0.05; const W = S.W, H = S.H, q4 = (v) => Math.round(v * 10000) / 10000;
    NET.send({ t: 's', at: +NET.hostNow().toFixed(1), tm: +time.toFixed(2), p: pts, b: bugs.filter((b) => b.st !== 'caught').map((b) => [b.id, b.i, q4(b.x / W), q4(b.y / H), +b.ang.toFixed(2), b.st === 'perch' ? 1 : 0]), n: [q4(me.x / W), q4(me.y / H), me.on ? 1 : 0, me.sw > 0 ? 1 : 0] }); }
}
function netGuest(dt) {
  const me = nets[NET.me], op = nets[NET.them], W = S.W, H = S.H;
  for (const N of nets) { N.cd = Math.max(0, N.cd - dt); if (N.sw > 0) { N.sw += dt; if (N.sw > 0.3) N.sw = 0; } }
  const kx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ky = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0); if (kx || ky) { me.on = true; me.x = clamp(me.x + kx * 220 * dt * (keys.ShiftLeft ? 0.4 : 1), 0, W); me.y = clamp(me.y + ky * 220 * dt * (keys.ShiftLeft ? 0.4 : 1), 60, H); }
  netNT -= dt; if (netNT <= 0) { netNT = 1 / 30; NET.send({ t: 'n', x: +(me.x / W).toFixed(4), y: +(me.y / H).toFixed(4), on: me.on ? 1 : 0 }); }
  const f = netBugs.at(NET.renderT()), last = netBugs.latest;
  if (last) { time = num(last.tm, 0, 999); if (Array.isArray(last.p)) pts = [last.p[0] | 0, last.p[1] | 0]; }
  if (f && f.b && Array.isArray(f.b.b)) {
    const A = new Map((f.a.b || []).map((r) => [r[0], r])), k = Math.min(1, f.f), keep = bugs.filter((b) => b.st === 'caught'), prev = new Map(bugs.map((b) => [b.id, b]));
    const live = f.b.b.filter((r) => !netCaught.has(r[0])).map((r) => { const a = A.get(r[0]) || r, o = prev.get(r[0]) || { flap: Math.random() * 6 }; const sp = SPECIES[r[1]] || SPECIES[0]; return { id: r[0], i: r[1] | 0, x: nlerp(a[2], r[2], k) * W, y: nlerp(a[3], r[3], k) * H, ang: nlerpAng(a[4], r[4], k), st: r[5] ? 'perch' : 'fly', flap: (o.flap || 0) + dt * (r[5] ? 3 : 16 + sp.speed * 6) }; });
    for (const b of keep) { b.ct += dt; } bugs = live.concat(keep.filter((b) => b.ct <= 0.9));
    if (f.b.n) { op.x = nlerp(f.a.n ? f.a.n[0] : f.b.n[0], f.b.n[0], k) * W; op.y = nlerp(f.a.n ? f.a.n[1] : f.b.n[1], f.b.n[1], k) * H; op.on = !!f.b.n[2]; if (f.b.n[3] && op.sw <= 0) op.sw = 0.001; }
  } else for (const b of bugs) if (b.st === 'caught') b.ct += dt;
}
window.__t = { NET, get scene() { return scene; }, get bugs() { return bugs; }, get nets() { return nets; }, get pts() { return pts; }, P, startTrip, endTrip, swoop, setScene: (s) => (scene = s), setTime: (t) => (time = t), spawn: (i, x, y) => { spawnBug(true); const b = bugs[bugs.length - 1]; if (i !== undefined) b.i = i; if (x !== undefined) { b.x = x; b.y = y; } return b; }, seeAll: () => { SPECIES.forEach((s, i) => (P.seen[i] = 1 + (i % 4))); } };
// [w28] nút ☰ của Hub ở góc trên trái: dời nút quay lại + tiêu đề của thanh trên cùng sang phải cho khỏi chồng
function mbX() { return Hub.menuBtn && document.documentElement.getAttribute('data-hub-mb') === 'tl' ? 50 : 0; }
