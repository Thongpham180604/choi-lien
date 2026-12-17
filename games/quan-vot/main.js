// Quần Vợt Mini – di chuyển để đón bóng, vợt tự đánh khi bóng tới gần. Đánh bằng mép vợt để bóng đi chéo hiểm hóc.
import { duel, Hub, T } from './duel.js';
const W = 360, H = 600, CL = 30, CR = 330, REACH = 34;
duel({
  W, H, split: 'tb', rounds: 5,
  hint: (mode) => (mode === 'duo' ? T('Kéo trên nửa sân của mình để chạy · P1 W A S D · P2 mũi tên', 'Drag on your half to run · P1 WASD · P2 arrows') : T('Kéo hoặc dùng phím để chạy, vợt tự đánh', 'Drag or use keys to run – the racket swings itself')),
  init: () => ({ p: [], b: {}, serve: 0, hits: 0 }),
  round(g) { g.p = [{ x: W / 2, y: H - 60, sw: 0 }, { x: W / 2, y: 60, sw: 0 }]; const s = g.serve; g.b = { x: W / 2, y: s ? 110 : H - 110, vx: (Math.random() - 0.5) * 120, vy: s ? 300 : -300, z: 0, last: s }; g.hits = 0; },
  update(dt, g, ctl, api) {
    g.p.forEach((p, i) => { const c = ctl[i]; if (c.pos) { const dx = c.pos.x - p.x, dy = c.pos.y - p.y, d = Math.hypot(dx, dy), s = Math.min(d, 420 * dt); if (d > 1) { p.x += dx / d * s; p.y += dy / d * s; } } else { p.x += c.x * 300 * dt; p.y += c.y * 300 * dt; } p.x = Math.max(16, Math.min(W - 16, p.x)); p.y = i ? Math.max(24, Math.min(H / 2 - 40, p.y)) : Math.max(H / 2 + 40, Math.min(H - 24, p.y)); p.sw = Math.max(0, p.sw - dt); });
    const b = g.b; b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.abs(Math.sin((b.y / H) * Math.PI * 2)) * 14;
    if (b.x < CL - 10 || b.x > CR + 10) { b.vx = -b.vx; b.x = Math.max(CL - 10, Math.min(CR + 10, b.x)); api.sound.tone(280, 0.03, 'square', 0.05); }
    for (let i = 0; i < 2; i++) { const p = g.p[i], toward = i ? b.vy < 0 : b.vy > 0; if (!toward) continue; const dx = b.x - p.x, dy = b.y - p.y;
      if (Math.abs(dx) < REACH && Math.abs(dy) < 18) { const off = dx / REACH, sp = Math.min(760, Math.hypot(b.vx, b.vy) * 1.06 + 8); const ang = off * 0.9 + ctl[i].x * 0.25; b.vx = Math.sin(ang) * sp; b.vy = (i ? 1 : -1) * Math.cos(ang) * sp; p.sw = 0.2; g.hits++; b.last = i; api.sound.tone(i ? 560 : 640, 0.05, 'triangle', 0.12); if (g.hits >= 16 && api.cpu()) Hub.unlock('rally'); } }
    if (b.y > H + 10) { g.serve = 0; return api.point(1, T('Ăn điểm!', 'Point!')); } if (b.y < -10) { g.serve = 1; if (api.cpu() && g.hits <= 1) Hub.unlock('ace'); return api.point(0, T('Ăn điểm!', 'Point!')); }
  },
  ai(g) { const me = g.p[1], b = g.b; let tx = W / 2, ty = 60; if (b.vy < 0) { const t = (b.y - me.y) / -b.vy; let x = b.x + b.vx * t; for (let k = 0; k < 3; k++) { if (x < CL - 10) x = 2 * (CL - 10) - x; if (x > CR + 10) x = 2 * (CR + 10) - x; } tx = x + (Math.random() - 0.5) * 18; } const dx = tx - me.x, dy = ty - me.y; return { x: Math.max(-1, Math.min(1, dx / 30)) * 0.92, y: Math.max(-1, Math.min(1, dy / 30)) * 0.5, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#6fb48a'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#5aa3d8'; ctx.fillRect(CL, 20, CR - CL, H - 40);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(CL, 20, CR - CL, H - 40); ctx.beginPath(); ctx.moveTo(CL + 30, 20); ctx.lineTo(CL + 30, H - 20); ctx.moveTo(CR - 30, 20); ctx.lineTo(CR - 30, H - 20); ctx.moveTo(CL + 30, H / 2 - 130); ctx.lineTo(CR - 30, H / 2 - 130); ctx.moveTo(CL + 30, H / 2 + 130); ctx.lineTo(CR - 30, H / 2 + 130); ctx.moveTo(W / 2, H / 2 - 130); ctx.lineTo(W / 2, H / 2 + 130); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(CL - 12, H / 2 - 3, CR - CL + 24, 6); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(CL - 12, H / 2 + 3, CR - CL + 24, 4);
    g.p.forEach((p, i) => { const c = i ? '#e8536f' : '#7b68c8'; ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 10, 16, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y - 3, 6, 0, 7); ctx.fill();
      const sw = p.sw > 0 ? (p.sw / 0.2) * 1.4 : 0; ctx.save(); ctx.translate(p.x + 14, p.y); ctx.rotate((i ? 1 : -1) * (0.6 - sw)); ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, i ? 14 : -14); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, i ? 24 : -24, 9, 11, 0, 0, 7); ctx.stroke(); ctx.restore(); });
    const b = g.b; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, 6, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e8f55a'; ctx.beginPath(); ctx.arc(b.x, b.y - b.z, 6.5, 0, 7); ctx.fill();
  }
});
