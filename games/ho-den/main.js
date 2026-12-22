// Hố Đen Tham Ăn – kéo hố đen đi khắp thị trấn, nuốt mọi thứ nhỏ hơn mình để lớn dần. 90 giây, nuốt càng nhiều càng tốt!
import { arcade, Hub, T, text, panel, rand, pick, clamp, EMOJI } from './arcade.js';
let W = 360, H = 600; const MW = 900, MH = 1300, TIME = 90;
const KINDS = [['🍬', 6, 1], ['🌼', 7, 1], ['🍎', 8, 2], ['⚽', 10, 3], ['🐤', 11, 4], ['🪑', 15, 6], ['🌳', 22, 12], ['🚲', 20, 10], ['🚗', 28, 20], ['🚌', 38, 40], ['🏠', 46, 60], ['⛲', 40, 50], ['🏢', 60, 120], ['🎡', 70, 200]];
const SPR = {};
function sprite(e) { if (SPR[e]) return SPR[e]; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = '50px ' + EMOJI; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 32, 36); return (SPR[e] = c); }
function world() { const o = []; for (let i = 0; i < 210; i++) { const k = KINDS[Math.min(KINDS.length - 1, Math.floor(Math.pow(Math.random(), 2.1) * KINDS.length))]; o.push({ x: rand(30, MW - 30), y: rand(30, MH - 30), e: k[0], r: k[1], v: k[2], a: 0, eat: 0 }); } return o; }
arcade({
  W, H, fluid: { minH: 480, maxW: 720, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); }, startOnTap: false,
  perks: [['time', '⏱', 'Thêm giờ', 'Extra time', '+5 giây mỗi ván', '+5 s per game', 4, 60], ['size', '🕳️', 'Hố lớn', 'Big start', 'Bắt đầu với hố to hơn', 'Start with a bigger hole', 3, 80], ['speed', '💨', 'Lướt nhanh', 'Swift', 'Di chuyển nhanh hơn 8%', 'Move 8% faster', 3, 50]],
  coins: (score) => score / 20,
  sub: () => T('Kéo để di chuyển hố đen · phím mũi tên / WASD', 'Drag to move the hole · arrows / WASD'),
  init(mode, api) { return { spK: 1 + api.perk('speed') * 0.08, x: MW / 2, y: MH / 2, r: 16 + api.perk('size') * 3, o: world(), score: 0, time: TIME + api.perk('time') * 5, tgt: null, eaten: 0, big: 0 }; },
  update(dt, g, api) {
    g.time -= dt; const sp = (150 + g.r * 1.5) * (g.spK || 1); let dx = 0, dy = 0; const k = api.held;
    if (k.has('ArrowLeft') || k.has('KeyA')) dx--; if (k.has('ArrowRight') || k.has('KeyD')) dx++; if (k.has('ArrowUp') || k.has('KeyW')) dy--; if (k.has('ArrowDown') || k.has('KeyS')) dy++;
    if (g.tgt) { dx = g.tgt.dx; dy = g.tgt.dy; const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; } }
    const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    g.x = clamp(g.x + dx * sp * dt, g.r, MW - g.r); g.y = clamp(g.y + dy * sp * dt, g.r, MH - g.r);
    for (const o of g.o) { if (o.eat) { o.eat += dt * 3; o.x += (g.x - o.x) * Math.min(1, dt * 8); o.y += (g.y - o.y) * Math.min(1, dt * 8); o.a += dt * 8; continue; }
      const d = Math.hypot(o.x - g.x, o.y - g.y);
      if (o.r < g.r * 0.92 && d < g.r - o.r * 0.3) { o.eat = 0.001; g.score += o.v; g.eaten++; g.r = Math.min(150, Math.sqrt(g.r * g.r + o.r * o.r * 0.35)); if (o.v >= 60) { g.big++; Hub.unlock('house'); } if (o.e === '🎡') Hub.unlock('wheel'); Hub.sound.tone(300 + Math.min(700, o.r * 10), 0.06, 'sine', 0.1); }
      else if (o.r >= g.r * 0.92 && d < g.r + o.r * 0.6) { o.a = Math.sin(api.t * 30) * 0.08; } else if (o.a) { o.a *= 0.9; if (Math.abs(o.a) < 0.002) o.a = 0; } }
    g.o = g.o.filter((o) => o.eat < 1);
    if (g.score >= 500) Hub.unlock('s500'); if (g.score >= 2000) Hub.unlock('s2000');
    if (g.time <= 0) { g.time = 0; api.end(g.score, { title: T('Hết giờ!', 'Time\'s up!'), lines: [T('Đã nuốt ', 'Swallowed ') + g.eaten + T(' món', ' things')] }); }
  },
  down(x, y, g) { g.tgt = { sx: x, sy: y, dx: 0, dy: 0 }; },
  move(x, y, d, g) { if (d && g.tgt) { g.tgt.dx = (x - g.tgt.sx) / 30; g.tgt.dy = (y - g.tgt.sy) / 30; } },
  up(x, y, g) { g.tgt = null; },
  draw(ctx, g, api) {
    const s = clamp(1.1 - (g.r - 16) / 220, 0.55, 1.1), cx = clamp(g.x - W / 2 / s, 0, MW - W / s), cy = clamp(g.y - H / 2 / s, 0, MH - H / s);
    ctx.fillStyle = '#9ed8a8'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.scale(s, s); ctx.translate(-cx, -cy);
    ctx.fillStyle = '#c8b99b'; for (let x = 150; x < MW; x += 300) ctx.fillRect(x - 18, 0, 36, MH); for (let y = 200; y < MH; y += 350) ctx.fillRect(0, y - 18, MW, 36);
    ctx.fillStyle = '#fff'; for (let x = 150; x < MW; x += 300) for (let y = 0; y < MH; y += 40) ctx.fillRect(x - 2, y, 4, 18);
    
    // hố
    const rg = ctx.createRadialGradient(g.x, g.y, g.r * 0.2, g.x, g.y, g.r); rg.addColorStop(0, '#120d24'); rg.addColorStop(0.8, '#2b2146'); rg.addColorStop(1, '#6c58bf'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, 7); ctx.fill();
    const halo = ctx.createRadialGradient(g.x, g.y, g.r, g.x, g.y, g.r * 1.6); halo.addColorStop(0, 'rgba(123,104,200,.35)'); halo.addColorStop(1, 'rgba(123,104,200,0)'); ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(g.x, g.y, g.r * 1.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(g.x, g.y, g.r + 1, 0, 7); ctx.stroke();
    ctx.lineCap = 'round'; for (let k = 0; k < 3; k++) { const a0 = api.t * (2.2 + k * 0.6) + k * 2.1; ctx.strokeStyle = ['#a99be0', '#5ad8d0', '#f6a6c5'][k]; ctx.globalAlpha = 0.85 - k * 0.2; ctx.lineWidth = 3.5 - k; ctx.beginPath(); ctx.arc(g.x, g.y, g.r * (0.55 + k * 0.17), a0, a0 + 1.6); ctx.stroke(); } ctx.globalAlpha = 1; ctx.lineCap = 'butt';
    ctx.strokeStyle = '#a99be0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(g.x, g.y, g.r + 2, api.t * 2, api.t * 2 + 4); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const vx0 = cx - 70, vx1 = cx + W / s + 70, vy0 = cy - 70, vy1 = cy + H / s + 70;
    for (const o of g.o) { if (o.x < vx0 || o.x > vx1 || o.y < vy0 || o.y > vy1) continue; const sc = (o.eat ? Math.max(0, 1 - o.eat) : 1) * o.r * 1.9, im = sprite(o.e); ctx.globalAlpha = o.r < g.r * 0.92 ? 1 : 0.85; if (o.a) { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.a); ctx.drawImage(im, -sc / 2, -sc / 2, sc, sc); ctx.restore(); } else ctx.drawImage(im, o.x - sc / 2, o.y - sc / 2, sc, sc); } ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic'; ctx.restore();
    text(ctx, String(g.score), 18, 42, 28, '#352d5c', 'left', 900);
    panel(ctx, W - 118, 22, 100, 26, 13, 'rgba(255,255,255,.8)'); text(ctx, '⏱ ' + Math.ceil(g.time) + 's', W - 68, 41, 15, g.time < 15 ? '#e8536f' : '#352d5c', 'center', 900);
    const nextK = KINDS.find((k) => k[1] >= g.r * 0.92); if (nextK) text(ctx, T('Sắp nuốt được: ', 'Next up: ') + nextK[0], W / 2, H - 18, 13, '#2a5a3a', 'center', 800);
  }
});
