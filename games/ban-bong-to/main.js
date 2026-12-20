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
    for (let y = 0, k = 0; y < H; y += 30, k++) { ctx.fillStyle = k % 2 ? '#d7efdf' : '#cbe9d5'; ctx.fillRect(0, y, W, 30); }
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W / 2, H / 2, 60, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(W / 2, H / 2, 4, 0, 7); ctx.stroke();
    // khung thành: lưới hai đầu
    for (const [y0, y1, c] of [[0, Y1 - GL + 10, '232,83,111'], [Y0 + GL - 10, H, '123,104,200']]) { ctx.fillStyle = 'rgba(' + c + ',.22)'; ctx.fillRect(0, y0, W, y1 - y0); ctx.strokeStyle = 'rgba(' + c + ',.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x < W; x += 10) { ctx.moveTo(x, y0); ctx.lineTo(x + 6, y1); ctx.moveTo(x + 6, y0); ctx.lineTo(x, y1); } ctx.stroke(); }
    ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, Y1 - GL + 10); ctx.lineTo(W, Y1 - GL + 10); ctx.stroke(); ctx.strokeStyle = '#7b68c8'; ctx.beginPath(); ctx.moveTo(0, Y0 + GL - 10); ctx.lineTo(W, Y0 + GL - 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(53,45,92,.1)'; ctx.lineWidth = 2; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); ctx.setLineDash([]);
    for (const s of g.sh) { const c = s.o ? '#e8536f' : '#7b68c8'; ctx.fillStyle = s.o ? 'rgba(232,83,111,.25)' : 'rgba(123,104,200,.25)'; ctx.beginPath(); ctx.ellipse(s.x, s.y + (s.o ? -7 : 7), 4, 9, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, 5.5, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s.x, s.y, 3.5, 0, 7); ctx.fill(); }
    const B = g.b; if (B) { const sp = Math.hypot(B.vx, B.vy); if (sp > 120) { ctx.save(); ctx.globalAlpha = Math.min(0.4, sp / 1500); ctx.strokeStyle = '#f2c14e'; ctx.lineCap = 'round'; ctx.lineWidth = BR * 1.4; ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x - B.vx * 0.07, B.y - B.vy * 0.07); ctx.stroke(); ctx.restore(); } ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.ellipse(B.x + 4, B.y + 8, BR, BR * 0.9, 0, 0, 7); ctx.fill(); const gr = ctx.createRadialGradient(B.x - 10, B.y - 12, 4, B.x, B.y, BR); gr.addColorStop(0, '#fff6c9'); gr.addColorStop(1, '#f2c14e'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(B.x, B.y, BR, 0, 7); ctx.fill(); ctx.save(); ctx.translate(B.x, B.y); ctx.rotate(B.x / BR); ctx.strokeStyle = 'rgba(200,140,30,.7)'; ctx.lineWidth = 3; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, BR * 0.62, k * 2.09, k * 2.09 + 1.1); ctx.stroke(); } ctx.fillStyle = '#e8536f'; ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); ctx.lineTo(Math.cos(a + 0.628) * 4, Math.sin(a + 0.628) * 4); } ctx.fill(); ctx.restore(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(B.x - 12, B.y - 14, 8, 5, -0.6, 0, 7); ctx.fill(); }
    g.p.forEach((p, i) => { const y = i ? Y1 : Y0; bong(ctx, p.x, y, R, { c: p.lock > 0 ? '#ffd0d0' : '#fff', rot: i ? Math.PI : 0 }); const by = y + (i ? -R - 10 : R + 5); ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.roundRect(p.x - 19, by, 38, 6, 3); ctx.fill(); ctx.fillStyle = p.lock > 0 ? (((t * 10) | 0) % 2 ? '#e8536f' : '#fff') : p.heat > 0.75 ? '#e8536f' : '#f2a93c'; ctx.beginPath(); ctx.roundRect(p.x - 19, by, Math.max(4, 38 * p.heat), 6, 3); ctx.fill(); });
  }
});
