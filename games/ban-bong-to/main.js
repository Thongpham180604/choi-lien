// Bắn Bóng Khổng Lồ – quả bóng to nằm giữa sân. Hai bên chạy dọc vạch nhà, bắn đạn bông để đẩy bóng về phía khung thành đối thủ. Đạn hai bên chạm nhau thì triệt tiêu; bắn liên tục sẽ quá nhiệt!
import { duel, Hub, T } from './duel.js';
import { bong } from './kit.js';
const W = 360, H = 600, R = 16, BR = 34, Y0 = H - 46, Y1 = 46, GL = 22;
duel({
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo ngang để chạy, chạm (hoặc giữ) để bắn · đẩy bóng chạm vạch đối thủ · P1 A D + Space · P2 ← → + Enter', 'Drag sideways to move, tap (or hold) to fire · push the ball over the rival line · P1 A D + Space · P2 ← → + Enter') : T('Kéo ngang để chạy, chạm hoặc giữ để bắn · coi chừng quá nhiệt', 'Drag sideways to move, tap or hold to fire · watch the heat')),
  init: () => ({ p: [], sh: [], b: null }),
  round(g) { g.sh = []; g.b = { x: W / 2, y: H / 2, vx: 0, vy: 0 }; g.p = [{ x: W / 2, heat: 0, lock: 0, cd: 0 }, { x: W / 2, heat: 0, lock: 0, cd: 0 }]; g.t = 0; },
  update(dt, g, ctl, api) { g.lv = api.lv; g.t += dt; const B = g.b;
    g.p.forEach((p, i) => { const c = ctl[i]; p.x = Math.max(R, Math.min(W - R, p.x + c.x * 240 * dt)); p.cd -= dt; p.lock -= dt; p.heat = Math.max(0, p.heat - dt * 0.55);
      if ((c.a || c.hold) && p.cd <= 0 && p.lock <= 0) { p.cd = 0.16; p.heat += 0.11; if (p.heat >= 1) { p.lock = 1.6; p.heat = 1; api.sound.tone(150, 0.2, 'sawtooth', 0.06); } g.sh.push({ x: p.x, y: i ? Y1 + R : Y0 - R, vy: i ? 520 : -520, o: i }); api.sound.tone(i ? 560 : 640, 0.03, 'square', 0.04); } });
    for (const s of g.sh) { s.y += s.vy * dt; if (s.y < 0 || s.y > H) s.dead = true;
      if (!s.dead && Math.hypot(s.x - B.x, s.y - B.y) < BR + 5) { s.dead = true; const dx = B.x - s.x, dy = B.y - s.y, d = Math.hypot(dx, dy) || 1; B.vx += dx / d * 9; B.vy += dy / d * 9 + (s.o ? 4 : -4); api.P.burst(s.x, s.y, s.o ? '#e8536f' : '#7b68c8', 4, 70, 0); } }
    for (const a of g.sh) if (!a.dead && a.o === 0) for (const b of g.sh) if (!b.dead && b.o === 1 && Math.abs(a.x - b.x) < 9 && Math.abs(a.y - b.y) < 14) { a.dead = b.dead = true; api.P.burst(a.x, (a.y + b.y) / 2, '#fff', 6, 80, 0); }
    g.sh = g.sh.filter((s) => !s.dead);
    const k = Math.exp(-1.4 * dt); B.vx *= k; B.vy *= k; B.x += B.vx * dt; B.y += B.vy * dt; if (B.x < BR || B.x > W - BR) { B.vx = -B.vx * 0.8; B.x = Math.max(BR, Math.min(W - BR, B.x)); }
    if (B.y - BR < Y1 - GL + 10) { if (api.cpu() && g.t < 12) Hub.unlock('blitz'); return api.point(0, T('Bóng qua vạch!', 'Over the line!')); }
    if (B.y + BR > Y0 + GL - 10) return api.point(1, T('Bóng qua vạch!', 'Over the line!'));
    if (g.t > 45 && Math.abs(B.y - H / 2) < 4 && Math.hypot(B.vx, B.vy) < 5) return api.tie(); },
  ai(g) { const me = g.p[1], B = g.b; if (!me) return null; const lv = g.lv || 1, danger = B.y < H / 2 - 40 || B.vy < -20; let tx = B.x + (B.x - W / 2) * 0.15;
    const incoming = g.sh.find((s) => s.o === 0 && Math.abs(s.x - me.x) < 10 && s.y < H / 2); if (incoming && !danger) tx = incoming.x;
    const dx = tx - me.x, hot = me.heat > 0.75 - lv * 0.02 && !danger; return { x: Math.max(-1, Math.min(1, dx / 20)), y: 0, a: false, hold: Math.abs(dx) < BR + 6 && !hot && Math.random() < 0.55 + lv * 0.045 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#e9f6ef'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fde5ec'; ctx.fillRect(0, 0, W, Y1 - GL + 10); ctx.fillStyle = '#ece4f9'; ctx.fillRect(0, Y0 + GL - 10, W, H);
    ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, Y1 - GL + 10); ctx.lineTo(W, Y1 - GL + 10); ctx.stroke(); ctx.strokeStyle = '#7b68c8'; ctx.beginPath(); ctx.moveTo(0, Y0 + GL - 10); ctx.lineTo(W, Y0 + GL - 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(53,45,92,.1)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); ctx.setLineDash([]);
    for (const s of g.sh) { ctx.fillStyle = s.o ? '#e8536f' : '#7b68c8'; ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, 7); ctx.fill(); }
    const B = g.b; if (B) { ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.ellipse(B.x + 4, B.y + 8, BR, BR * 0.9, 0, 0, 7); ctx.fill(); const gr = ctx.createRadialGradient(B.x - 10, B.y - 12, 4, B.x, B.y, BR); gr.addColorStop(0, '#fff6c9'); gr.addColorStop(1, '#f2c14e'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(B.x, B.y, BR, 0, 7); ctx.fill(); ctx.strokeStyle = '#e0a52c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(B.x, B.y, BR * 0.62, t, t + 2); ctx.stroke(); }
    g.p.forEach((p, i) => { const y = i ? Y1 : Y0; bong(ctx, p.x, y, R, { c: p.lock > 0 ? '#ffd0d0' : '#fff', rot: i ? Math.PI : 0 }); ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.fillRect(p.x - 18, y + (i ? -R - 9 : R + 5), 36, 4); ctx.fillStyle = p.heat > 0.75 ? '#e8536f' : '#f2a93c'; ctx.fillRect(p.x - 18, y + (i ? -R - 9 : R + 5), 36 * p.heat, 4); });
  }
});
