// Sumo Bông – hai cục bông đẩy nhau trên sàn đấu tròn. Ai bị đẩy ra ngoài thua hiệp. Chạm nhanh để lao (có thời gian hồi).
import { duel, Hub, T } from './duel.js';
const W = 360, H = 600, CX = 180, CY = 300, AR = 150, R = 26;
function blob(ctx, x, y, r, c, look, sq) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(2, r * 0.85, r, r * 0.35, 0, 0, 7); ctx.fill();
  ctx.scale(1 + sq, 1 - sq); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.95, r * 0.6, r * 0.25, 0, 0, 7); ctx.fill(); // băng đô
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(-r * 0.3 + look[0] * 4, -r * 0.05 + look[1] * 4, r * 0.12, 0, 7); ctx.arc(r * 0.3 + look[0] * 4, -r * 0.05 + look[1] * 4, r * 0.12, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(-r * 0.6, r * 0.3, r * 0.14, 0, 7); ctx.arc(r * 0.6, r * 0.3, r * 0.14, 0, 7); ctx.fill(); ctx.restore();
}
duel({
  W, H, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Kéo để di chuyển, chạm nhanh để lao · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to move, tap to dash · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để di chuyển, chạm nhanh để lao', 'Drag to move, tap to dash')),
  init: () => ({ b: [], shrink: 0, t: 0 }),
  round(g) { g.t = 0; g.shrink = 0; g.b = [{ x: CX, y: CY + 70, vx: 0, vy: 0, cd: 0, dash: 0, fx: 0, fy: -1 }, { x: CX, y: CY - 70, vx: 0, vy: 0, cd: 0, dash: 0, fx: 0, fy: 1 }]; },
  update(dt, g, ctl, api) {
    g.t += dt; if (g.t > 15) g.shrink = Math.min(70, (g.t - 15) * 4);
    g.b.forEach((b, i) => { const c = ctl[i], m = Math.hypot(c.x, c.y); if (m > 0.1) { b.fx = c.x / m; b.fy = c.y / m; }
      b.vx += c.x * 900 * dt; b.vy += c.y * 900 * dt; b.cd -= dt; b.dash -= dt;
      if (c.a && b.cd <= 0) { b.vx += b.fx * 520; b.vy += b.fy * 520; b.cd = 1.1; b.dash = 0.25; api.sound.tone(240, 0.1, 'sawtooth', 0.08); api.P.burst(b.x - b.fx * R, b.y - b.fy * R, '#fff', 6, 80, 0); }
      const k = Math.exp(-3.2 * dt); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; });
    const [a, b] = g.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < 2 * R && d > 0) { const nx = dx / d, ny = dy / d, ov = 2 * R - d; a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const j = -1.6 * rv / 2, ka = a.dash > 0 ? 0.6 : 1, kb = b.dash > 0 ? 0.6 : 1; a.vx -= j * nx * ka; a.vy -= j * ny * ka; b.vx += j * nx * kb; b.vy += j * ny * kb; if (-rv > 250) { api.sound.tone(160, 0.08, 'square', 0.1); api.P.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#f2c14e', 8, 120, 0); Hub.vibrate && Hub.vibrate(20); } } }
    const rr = AR - g.shrink;
    const out = g.b.map((q) => Math.hypot(q.x - CX, q.y - CY) > rr + R * 0.2);
    if (out[0] && out[1]) return api.tie(); if (out[0]) return api.point(1, T('Ra ngoài!', 'Pushed out!')); if (out[1]) { if (api.cpu() && g.t < 5) Hub.unlock('quick'); return api.point(0, T('Ra ngoài!', 'Pushed out!')); }
  },
  ai(g) { const me = g.b[1], op = g.b[0], dc = Math.hypot(me.x - CX, me.y - CY), rr = AR - g.shrink; let tx = op.x, ty = op.y;
    if (dc > rr * 0.7) { tx = CX + (op.x - CX) * 0.3; ty = CY + (op.y - CY) * 0.3; }
    else { const ox = op.x - CX, oy = op.y - CY, od = Math.hypot(ox, oy) || 1; tx = op.x - ox / od * 20; ty = op.y - oy / od * 20; }
    const dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy) || 1, near = Math.hypot(op.x - me.x, op.y - me.y) < 110 && dc < rr * 0.75;
    return { x: dx / d * 0.85, y: dy / d * 0.85, a: near && Math.random() < 0.05 };
  },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    ctx.fillStyle = '#f3e6d0'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#e0c89c'; ctx.beginPath(); ctx.arc(CX, CY, AR + 18, 0, 7); ctx.fill();
    ctx.fillStyle = '#f8ecd4'; ctx.beginPath(); ctx.arc(CX, CY, AR - g.shrink, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c84a5a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(CX, CY, AR - g.shrink, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#b08a5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(CX - 30, CY - 20); ctx.lineTo(CX - 30, CY + 20); ctx.moveTo(CX + 30, CY - 20); ctx.lineTo(CX + 30, CY + 20); ctx.stroke();
    g.b.forEach((b, i) => { const sp = Math.hypot(b.vx, b.vy), sq = Math.min(0.15, sp / 3000); blob(ctx, b.x, b.y, R, i ? '#e8536f' : '#7b68c8', [b.fx, b.fy], sq);
      if (b.cd > 0) { ctx.strokeStyle = 'rgba(53,45,92,.3)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, R + 7, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - b.cd / 1.1)); ctx.stroke(); } });
    if (g.shrink > 0) { ctx.font = '800 13px system-ui'; ctx.fillStyle = '#c84a5a'; ctx.textAlign = 'center'; ctx.fillText(T('Sàn đang thu nhỏ!', 'The ring is shrinking!'), CX, CY + AR + 46); }
  }
});
