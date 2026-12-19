// Khúc Côn Cầu Đĩa – đẩy đĩa trượt vào khung thành đối thủ. Cảm ứng: kéo gậy ở nửa sân của mình; bàn phím: P1 W A S D, P2 mũi tên.
import { duel, Hub, T } from './duel.js';
const W = 360, H = 600, MR = 24, PR = 15, GOAL = 130, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
duel({
  W, H, split: 'tb', rounds: 5,
  init: () => ({ m: [{ x: W / 2, y: H - 80, vx: 0, vy: 0 }, { x: W / 2, y: 80, vx: 0, vy: 0 }], pk: { x: W / 2, y: H / 2, vx: 0, vy: 0 }, serve: 0, hits: 0 }),
  round(g) { g.m[0].x = g.m[1].x = W / 2; g.m[0].y = H - 80; g.m[1].y = 80; g.pk = { x: W / 2, y: g.serve ? H / 2 - 70 : H / 2 + 70, vx: 0, vy: 0 }; g.hits = 0; },
  update(dt, g, ctl, api) {
    g.m.forEach((m, i) => { const c = ctl[i], ox = m.x, oy = m.y, y0 = i ? MR : H / 2 + MR, y1 = i ? H / 2 - MR : H - MR;
      if (c.pos) { const tx = c.pos.x, ty = c.pos.y, d = Math.hypot(tx - m.x, ty - m.y), sp = Math.min(d, 1100 * dt); if (d > 0.5) { m.x += (tx - m.x) / d * sp; m.y += (ty - m.y) / d * sp; } }
      else { m.x += c.x * 430 * dt; m.y += c.y * 430 * dt; }
      m.x = cl(m.x, MR, W - MR); m.y = cl(m.y, y0, y1); m.vx = (m.x - ox) / dt; m.vy = (m.y - oy) / dt; });
    const p = g.pk, steps = 4;
    for (let k = 0; k < steps; k++) {
      const h = dt / steps; p.x += p.vx * h; p.y += p.vy * h;
      if (p.x < PR) { p.x = PR; p.vx = Math.abs(p.vx) * 0.9; api.sound.tone(300, 0.03, 'square', 0.05); } if (p.x > W - PR) { p.x = W - PR; p.vx = -Math.abs(p.vx) * 0.9; api.sound.tone(300, 0.03, 'square', 0.05); }
      const inGoal = Math.abs(p.x - W / 2) < GOAL / 2;
      if (p.y < PR && !inGoal) { p.y = PR; p.vy = Math.abs(p.vy) * 0.9; } if (p.y > H - PR && !inGoal) { p.y = H - PR; p.vy = -Math.abs(p.vy) * 0.9; }
      if (p.y < -PR) { g.serve = 1; api.P.burst(p.x, 10, '#7b68c8', 20, 160, 0); if (g.hits >= 1 && api.cpu()) Hub.unlock('goal'); return api.point(0, T('Vào!', 'Goal!')); }
      if (p.y > H + PR) { g.serve = 0; api.P.burst(p.x, H - 10, '#e8536f', 20, 160, 0); return api.point(1, T('Vào!', 'Goal!')); }
      for (const m of g.m) { const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy); if (d < MR + PR && d > 0) { const nx = dx / d, ny = dy / d; p.x = m.x + nx * (MR + PR); p.y = m.y + ny * (MR + PR); const rv = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny; if (rv < 0) { p.vx -= 1.9 * rv * nx; p.vy -= 1.9 * rv * ny; } g.hits++; api.sound.tone(520, 0.03, 'triangle', 0.08); } }
    }
    const sp = Math.hypot(p.vx, p.vy);
    // đĩa nằm yên quá lâu thì tự trôi nhẹ sang phía bên kia (tránh ván bị treo)
    g.idle = sp < 25 ? (g.idle || 0) + dt : 0; if (g.idle > 3.5) { g.idle = 0; p.vy = p.y > H / 2 ? -160 : 160; p.vx = (Math.random() - 0.5) * 80; api.sound.tone(700, 0.06, 'sine', 0.06); }
    if (sp > 1300) { p.vx *= 1300 / sp; p.vy *= 1300 / sp; } p.vx *= Math.exp(-0.25 * dt); p.vy *= Math.exp(-0.25 * dt);
    if (sp > 1100 && api.cpu()) Hub.unlock('smash');
  },
  ai(g, dt) {
    const m = g.m[1], p = g.pk, lv = 0.75; let tx, ty;
    if (p.y < H / 2 + 20 && (p.vy < 120 || p.y < m.y)) { tx = p.x + (p.x - W / 2) * 0.1; ty = p.y - 26; if (p.y < m.y + 6) { tx = p.x + (p.x < W / 2 ? 30 : -30); ty = p.y - 40; } }
    else { tx = W / 2 + (p.x - W / 2) * 0.55; ty = 70; }
    const d = Math.hypot(tx - m.x, ty - m.y), s = Math.min(1, d / 30) * lv; return { x: d ? (tx - m.x) / d * s * 1.6 : 0, y: d ? (ty - m.y) / d * s * 1.6 : 0, a: false };
  },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#eaf6ff'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#c3dcf2'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); ctx.beginPath(); ctx.arc(W / 2, H / 2, 50, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, 0, 80, 0, Math.PI); ctx.stroke(); ctx.beginPath(); ctx.arc(W / 2, H, 80, Math.PI, 7); ctx.stroke();
    ctx.fillStyle = '#e8536f'; ctx.fillRect(W / 2 - GOAL / 2, 0, GOAL, 6); ctx.fillStyle = '#7b68c8'; ctx.fillRect(W / 2 - GOAL / 2, H - 6, GOAL, 6);
    const p = g.pk; ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.arc(p.x + 2, p.y + 3, PR, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(p.x, p.y, PR, 0, 7); ctx.fill(); ctx.strokeStyle = '#6a6290'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, PR - 5, 0, 7); ctx.stroke();
    g.m.forEach((m, i) => { const c = i ? '#e8536f' : '#7b68c8'; ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.arc(m.x + 2, m.y + 4, MR, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(m.x, m.y, MR, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(m.x, m.y, MR * 0.55, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(m.x, m.y, MR * 0.3, 0, 7); ctx.fill(); });
  }
});
