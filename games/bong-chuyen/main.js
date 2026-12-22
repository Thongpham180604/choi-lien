// Bóng Chuyền Bông – hai cục bông đỡ bóng qua lưới. Bóng chạm sân bên nào thì bên kia ghi điểm. Chơi ngang màn hình để thoải mái nhất.
import { duel, Hub, T } from './duel.js';
const W = 600, H = 340, GY = H - 34, R = 38, BR = 11, NX = W / 2, NH = 70, G = 950;
duel({
  W, H, split: 'lr', rounds: 7,
  hint: (mode) => (mode === 'duo' ? T('P1: A D di chuyển, W nhảy · P2: ← → và ↑ · Cảm ứng: kéo ngang, vuốt lên/chạm để nhảy', 'P1: A D move, W jump · P2: ← → and ↑ · Touch: drag sideways, swipe up/tap to jump') : T('← → di chuyển, ↑ hoặc Space để nhảy', '← → to move, ↑ or Space to jump')),
  init: () => ({ p: [], b: {}, serve: 0, touches: 0, rally: 0 }),
  round(g) { g.p = [{ x: 150, y: GY, vx: 0, vy: 0 }, { x: 450, y: GY, vx: 0, vy: 0 }]; g.b = { x: g.serve ? 450 : 150, y: 90, vx: 0, vy: 0 }; g.rally = 0; },
  update(dt, g, ctl, api) {
    g.p.forEach((p, i) => { const c = ctl[i]; p.vx = c.x * 330; if ((c.y < -0.5 || c.a) && p.y >= GY) p.vy = -560; p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > GY) { p.y = GY; p.vy = 0; } const lo = i ? NX + 4 + R : R, hi = i ? W - R : NX - 4 - R; p.x = Math.max(lo, Math.min(hi, p.x)); });
    const b = g.b, n = 3;
    for (let k = 0; k < n; k++) { const h = dt / n; b.vy += G * 0.55 * h; b.x += b.vx * h; b.y += b.vy * h;
      if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); } if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); } if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy); }
      if (b.y > GY - NH - BR && Math.abs(b.x - NX) < 4 + BR) { if (b.y < GY - NH) { b.vy = -Math.abs(b.vy) * 0.8; b.y = GY - NH - BR; } else { b.vx = b.x < NX ? -Math.abs(b.vx) : Math.abs(b.vx); b.x = b.x < NX ? NX - 4 - BR : NX + 4 + BR; } }
      for (const p of g.p) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy); if (d < R + BR && dy < 4 && d > 0) { const nx = dx / d, ny = dy / d; b.x = p.x + nx * (R + BR); b.y = p.y + ny * (R + BR); const rv = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny; if (rv < 0) { b.vx -= 2 * rv * nx; b.vy -= 2 * rv * ny; b.vx += p.vx * 0.3; } const sp = Math.hypot(b.vx, b.vy); if (sp < 380) { b.vx *= 380 / sp; b.vy *= 380 / sp; } if (sp > 720) { b.vx *= 720 / sp; b.vy *= 720 / sp; } g.rally++; api.sound.tone(500, 0.04, 'triangle', 0.1); if (g.rally >= 20 && api.cpu()) Hub.unlock('rally'); } }
      if (b.y > GY - BR) { const side = b.x < NX ? 0 : 1; g.serve = 1 - side; api.P.burst(b.x, GY, '#f2c14e', 14, 120, 0); return api.point(1 - side, T('Chạm sân!', 'In!')); } }
  },
  ai(g, dt, L = 5) { const me = g.p[1], b = g.b; let tx = 450;
    if (b.x > NX - 40 || b.vx > 0) { // dự đoán điểm rơi
      let x = b.x, y = b.y, vx = b.vx, vy = b.vy; for (let k = 0; k < 160 && y < GY - R * 0.6; k++) { vy += G * 0.55 / 60; x += vx / 60; y += vy / 60; if (x > W - BR) { x = W - BR; vx = -vx; } if (x < NX + BR && vx < 0 && b.x > NX) break; } tx = Math.max(NX + 20, x + 14); }
    const dx = tx - me.x, jump = Math.abs(b.x - me.x) < 60 && b.y < GY - 90 && b.y > GY - 200 && b.x > NX && Math.random() < 0.035 + 0.012 * L;
    return { x: Math.abs(dx) > 6 ? Math.sign(dx) * Math.min(1, Math.abs(dx) / 40) : 0, y: jump ? -1 : 0, a: false };
  },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#bfe6ff'); sky.addColorStop(1, '#fdf3e2'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fbe0a8'; ctx.fillRect(0, GY, W, H - GY); ctx.fillStyle = '#f4cf88'; for (let x = 0; x < W; x += 24) ctx.fillRect(x, GY + 10 + (x % 48 ? 6 : 0), 10, 3);
    ctx.fillStyle = '#fff'; ctx.fillRect(NX - 4, GY - NH, 8, NH); ctx.fillStyle = '#7d86a6'; ctx.fillRect(NX - 5, GY - NH - 4, 10, 6);
    g.p.forEach((p, i) => { const c = i ? '#e8536f' : '#7b68c8'; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x, p.y, R, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(p.x - 10, p.y - 22, 8, 0, 7); ctx.fill();
      const ex = p.x + (i ? -12 : 12), ey = p.y - 20, dx = g.b.x - ex, dy = g.b.y - ey, d = Math.hypot(dx, dy) || 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(ex + dx / d * 4, ey + dy / d * 4, 3.5, 0, 7); ctx.fill(); });
    const b = g.b; { const sp = Math.hypot(b.vx || 0, b.vy || 0); if (sp > 200) { ctx.save(); ctx.globalAlpha = Math.min(0.35, sp / 2400); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05); ctx.stroke(); ctx.restore(); } } ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(b.x, GY + 2, 10, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.fill(); ctx.strokeStyle = '#f29c3c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, BR - 1, 0.4, 2.4); ctx.stroke(); ctx.beginPath(); ctx.arc(b.x, b.y, BR - 1, 3.5, 5.6); ctx.stroke();
    if (b.y < 0) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(b.x, 4); ctx.lineTo(b.x - 6, 14); ctx.lineTo(b.x + 6, 14); ctx.fill(); }
  }
});
