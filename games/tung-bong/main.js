// Tung Bóng – chạm vào quả bóng để hất nó lên, đừng để chạm đất! Càng lâu càng nhiều bóng.
import { arcade, Hub, T, text, panel, rand, clamp } from './arcade.js';
let SKY = null;
let W = 360, H = 600, GROUND = H - 40; const R = 30, GR = 760;
function relay() { GROUND = H - 40; SKY = null; } // [w20] sân co giãn
const COLS = ['#f29c3c', '#4a8fe0', '#e8536f', '#3fb47a'];
function addBall(g) { g.balls.push({ x: rand(80, W - 80), y: 120, vx: rand(-40, 40), vy: -100, r: g.rr || R, spin: 0, rot: 0, c: COLS[g.balls.length % COLS.length], flash: 0 }); }
arcade({
  fluid: { minH: 470, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  perks: [['big', '⚽', 'Bóng to', 'Big ball', 'Bóng to hơn 8%', 'Balls 8% bigger', 3, 50], ['soft', '🪶', 'Rơi chậm', 'Floaty', 'Bóng rơi chậm hơn 6%', 'Balls fall 6% slower', 3, 60], ['save', '🛟', 'Cứu thua', 'Rescue', 'Bóng chạm đất được nảy lại 1 lần', 'A ball that lands bounces back once', 2, 150]],
  coins: (score) => score / 2,
  W, H, modes: [['normal', 'Bóng đá', 'Football'], ['feather', 'Lông vũ', 'Feather'], ['storm', 'Bão', 'Storm']],
  sub: (m) => m === 'storm' ? T('Trọng lực tăng dần, gió thổi ngang đổi chiều – giữ bóng được bao lâu?', 'Gravity keeps rising and the wind swings sideways – how long can you last?') : T('Chạm vào bóng để hất lên · chạm lệch bên để đẩy sang ngang', 'Tap a ball to kick it up · tap off-centre to send it sideways'),
  onStart: (g) => { g.balls[0].vy = -480; },
  bestFmt: (v) => v + T(' lần chạm', ' touches'),
  init: (mode, api) => { const g = { ring: null, ringT: 5, rings: 0, balls: [], score: 0, next: 15, mode, combo: 0, t: 0, rr: R * (1 + api.perk('big') * 0.08), gk: 1 - api.perk('soft') * 0.06, saves: api.perk('save') }; addBall(g); return g; },
  down(x, y, g, api) { if (api.state !== 'run') return; let best = null, bd = 1e9; for (const b of g.balls) { const d = Math.hypot(b.x - x, b.y - y); if (d < b.r + 26 && d < bd) { bd = d; best = b; } }
    if (!best) { g.combo = 0; return; } const off = clamp((best.x - x) / best.r, -1.2, 1.2); best.vy = -(g.mode === 'feather' ? 520 : g.mode === 'storm' ? 610 * Math.sqrt(Math.min(1.7, 1 + g.t * 0.008)) : 610) - Math.random() * 40; best.vx = clamp(best.vx * 0.3 + off * 220, -300, 300); best.spin = off * 8; best.flash = 0.15;
    g.score++; g.combo++; if (Math.abs(off) < 0.18) { g.score++; api.P.text(best.x, best.y - best.r - 10, T('Chuẩn! +1', 'Perfect! +1'), '#6c58bf'); } Hub.sound.tone(260 + Math.min(600, g.combo * 12), 0.05, 'triangle', 0.1); api.P.burst(x, y, '#fff', 5, 100, 200); if (g.combo >= 10 && g.combo % 10 === 0) api.P.text(best.x, best.y - 40, 'x' + g.combo, '#f2c14e');
    if (g.score >= g.next && g.balls.length < 4) { g.next += 20 + g.balls.length * 15; addBall(g); Hub.toast(T('Thêm một quả bóng!', 'Another ball!')); }
    if (g.score >= 50) Hub.unlock('s50'); if (g.score >= 150) Hub.unlock('s150'); if (g.balls.length >= 3) Hub.unlock('three'); },
  key(c, g, api) { if (c !== 'Space' && c !== 'ArrowUp') return; let low = null; for (const b of g.balls) if (!low || b.y > low.y) low = b; if (low && low.y > H * 0.45) this.down(low.x + rand(-6, 6), low.y + 6, g, api); },
  update(dt, g, api) { g.t += dt;
    if (!g.ring && (g.ringT -= dt) <= 0) g.ring = { x: rand(60, W - 60), y: rand(150, 300), t: 0 };
    if (g.ring) { g.ring.t += dt; for (const b of g.balls) if (Math.hypot(b.x - g.ring.x, b.y - g.ring.y) < 30) { g.score += 5; g.rings++; api.P.burst(g.ring.x, g.ring.y, '#f2c14e', 18, 160, 100); api.P.text(g.ring.x, g.ring.y - 30, '+5', '#c99a2e'); Hub.sound.play('bonus'); g.ring = null; g.ringT = rand(3, 6); break; } if (g.ring && g.ring.t > 8) { g.ring = null; g.ringT = rand(2, 4); } } const grav = (g.mode === 'feather' ? GR * 0.55 : GR) * g.gk * (g.mode === 'storm' ? Math.min(1.7, 1 + g.t * 0.008) : 1); // [w21] Bão: trọng lực tăng dần + gió ngang đổi chiều
    if (g.mode === 'storm') { g.wind = Math.sin(g.t * 0.35) * Math.min(160, 30 + g.t * 1.5); for (const b of g.balls) b.vx += g.wind * dt; }
    for (const b of g.balls) { b.vy += grav * dt; if (g.mode === 'feather') b.vy = Math.min(b.vy, 260); b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt; b.spin *= 0.99; b.flash = Math.max(0, b.flash - dt);
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.8; } if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.8; } if (b.y < b.r + 40) { b.y = b.r + 40; b.vy = Math.abs(b.vy) * 0.4; }
      if (b.y > GROUND - b.r && g.score === 0) { b.y = GROUND - b.r; b.vy = -520; b.vx *= 0.6; Hub.sound.tone(180, 0.05, 'triangle', 0.06); continue; } // khởi động: chưa chạm lần nào thì bóng còn nảy
      if (b.y > GROUND - b.r && g.saves > 0) { g.saves--; b.y = GROUND - b.r; b.vy = -640; g.combo = 0; Hub.sound.play('bonus'); Hub.toast(T('🛟 Cứu thua! Còn ', '🛟 Rescued! Left: ') + g.saves); continue; }
      if (b.y > GROUND - b.r) { b.y = GROUND - b.r; api.shake(5); Hub.vibrate(60); return api.end(g.score, { title: T('Bóng chạm đất!', 'The ball hit the ground!'), lines: [T('Số bóng cùng lúc: ', 'Balls at once: ') + g.balls.length], format: (v) => v + T(' lần chạm', ' touches') }); } }
    for (let i = 0; i < g.balls.length; i++) for (let j = i + 1; j < g.balls.length; j++) { const a = g.balls[i], b = g.balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r; if (d > 0 && d < m) { const nx = dx / d, ny = dy / d, p = (m - d) / 2; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p; const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { a.vx += rv * nx; a.vy += rv * ny; b.vx -= rv * nx; b.vy -= rv * ny; } } } },
  draw(ctx, g, api) {
    if (!SKY) { SKY = ctx.createLinearGradient(0, 0, 0, H); SKY.addColorStop(0, '#9fd8ff'); SKY.addColorStop(0.7, '#dff3ff'); SKY.addColorStop(1, '#fff6e3'); }
    ctx.fillStyle = SKY; ctx.fillRect(0, 0, W, H);
    // mây trôi + đồi xa
    ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 4; k++) { const x = ((k * 131 + api.t * (8 + k * 3)) % (W + 140)) - 70, y = 70 + k * 58; ctx.beginPath(); ctx.ellipse(x, y, 34, 12, 0, 0, 7); ctx.ellipse(x - 18, y + 3, 20, 9, 0, 0, 7); ctx.ellipse(x + 16, y - 6, 18, 12, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#bfe3c4'; ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.quadraticCurveTo(W * 0.25, GROUND - 60, W * 0.55, GROUND - 10); ctx.quadraticCurveTo(W * 0.8, GROUND - 50, W, GROUND - 20); ctx.lineTo(W, GROUND); ctx.fill();
    ctx.fillStyle = '#9ed8a8'; ctx.fillRect(0, GROUND, W, H - GROUND); ctx.fillStyle = '#8bc996'; for (let x = 0; x < W; x += 30) ctx.fillRect(x, GROUND, 15, H - GROUND); ctx.fillStyle = '#7dbf89'; ctx.fillRect(0, GROUND, W, 3);
    for (const b of g.balls) { const hgt = clamp((GROUND - b.y) / 500, 0, 1); ctx.fillStyle = 'rgba(53,45,92,' + (0.25 - hgt * 0.18) + ')'; ctx.beginPath(); ctx.ellipse(b.x, GROUND + 4, b.r * (1 - hgt * 0.5), 6, 0, 0, 7); ctx.fill(); }
    for (const b of g.balls) { ctx.save(); ctx.translate(b.x, b.y); if (b.flash > 0) { const q = b.flash / 0.15 * 0.18; ctx.scale(1 + q, 1 - q); } ctx.rotate(b.rot);
      if (g.mode === 'feather') { ctx.fillStyle = b.c; ctx.beginPath(); ctx.ellipse(0, 6, 12, 26, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-1, -20, 2, 46); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 24, 10, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = b.flash > 0 ? '#fff' : '#fff'; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fill(); ctx.fillStyle = b.c; for (let k = 0; k < 5; k++) { const a = k * 1.2566; ctx.beginPath(); ctx.arc(Math.cos(a) * b.r * 0.62, Math.sin(a) * b.r * 0.62, b.r * 0.24, 0, 7); ctx.fill(); } ctx.beginPath(); ctx.arc(0, 0, b.r * 0.28, 0, 7); ctx.fill(); ctx.rotate(-b.rot); const sh = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.4, b.r * 0.1, 0, 0, b.r); sh.addColorStop(0, 'rgba(255,255,255,.55)'); sh.addColorStop(0.55, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(40,30,80,.28)'); ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.stroke(); }
      ctx.restore(); if (b.y < 70) { ctx.fillStyle = b.c; ctx.beginPath(); ctx.moveTo(b.x, 46); ctx.lineTo(b.x - 7, 58); ctx.lineTo(b.x + 7, 58); ctx.fill(); } }
    if (g.ring) { const r = g.ring, a = Math.min(1, r.t * 3, (8 - r.t) * 2), pu = 1 + Math.sin(r.t * 6) * 0.06; ctx.globalAlpha = a; ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(r.x, r.y, 24 * pu, 0, 7); ctx.stroke(); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#c99a2e'; ctx.font = '900 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('+5', r.x, r.y + 5); ctx.globalAlpha = 1; }
    text(ctx, String(g.score), W / 2, 110, 54, 'rgba(53,45,92,.18)', 'center', 900);
    if (g.mode === 'storm' && g.wind) { const w = g.wind; text(ctx, '💨 ' + (w > 0 ? '→ ' : '← ') + Math.round(Math.abs(w)), W / 2, 138, 14, '#4a6b9c', 'center', 900); ctx.strokeStyle = 'rgba(120,150,200,.25)'; ctx.lineWidth = 2; for (let i = 0; i < 6; i++) { const y = 170 + i * 70, x = ((g.t * w * 1.5 + i * 97) % (W + 80) + W + 80) % (W + 80) - 40; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.sign(w) * 30, y); ctx.stroke(); } }
    if (g.score === 0 && api.state === 'run' && g.balls[0]) { const b0 = g.balls[0], bo = Math.sin(api.t * 8) * 4; text(ctx, T('Chạm vào bóng!', 'Tap the ball!'), W / 2, 180, 18, '#6c58bf', 'center', 900); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.moveTo(b0.x, b0.y - b0.r - 8 + bo); ctx.lineTo(b0.x - 9, b0.y - b0.r - 22 + bo); ctx.lineTo(b0.x + 9, b0.y - b0.r - 22 + bo); ctx.fill(); }
    if (g.combo >= 5) text(ctx, T('Chuỗi ', 'Combo ') + g.combo, W / 2, 140, 14, '#6c58bf', 'center', 800);
  }
});
