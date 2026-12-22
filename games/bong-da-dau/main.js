// Bóng Đá Đầu To – hai cầu thủ đầu to đánh đầu, sút bóng vào khung thành đối thủ. Ai ghi 5 bàn trước thắng.
import { duel, Hub, T } from './duel.js';
const W = 600, H = 340, GY = H - 30, R = 26, BR = 12, GW = 44, GH = 120, G = 1000;
duel({
  W, H, split: 'lr', rounds: 5,
  hint: (mode) => (mode === 'duo' ? T('P1: A D, W nhảy, Space sút · P2: ← →, ↑ nhảy, Enter sút · Cảm ứng: kéo ngang, vuốt lên nhảy, chạm để sút', 'P1: A D, W jump, Space kick · P2: ← →, ↑ jump, Enter kick · Touch: drag, swipe up to jump, tap to kick') : T('← → chạy, ↑ nhảy, Space sút', '← → run, ↑ jump, Space kick')),
  init: () => ({ p: [], b: {}, kick: [0, 0], serve: 0 }),
  round(g) { g.p = [{ x: 150, y: GY - R, vx: 0, vy: 0, f: 1 }, { x: 450, y: GY - R, vx: 0, vy: 0, f: -1 }]; g.b = { x: W / 2, y: 80, vx: (g.serve ? 1 : -1) * 40, vy: 0, r: 0 }; g.kick = [0, 0]; },
  update(dt, g, ctl, api) {
    g.p.forEach((p, i) => { const c = ctl[i]; p.vx = c.x * 300; if (c.x) p.f = Math.sign(c.x); if (c.y < -0.5 && p.y >= GY - R - 1) p.vy = -540; p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > GY - R) { p.y = GY - R; p.vy = 0; } p.x = Math.max(GW + R, Math.min(W - GW - R, p.x));
      g.kick[i] = Math.max(0, g.kick[i] - dt); if (c.a && !g.kick[i]) { g.kick[i] = 0.25; const b = g.b, fx = p.x + p.f * 26, fy = p.y + R * 0.8; if (Math.hypot(b.x - fx, b.y - fy) < 40) { b.vx = p.f * 620; b.vy = -380; api.sound.tone(180, 0.08, 'square', 0.12); api.P.burst(b.x, b.y, '#fff', 6, 90, 0); } } });
    // hai cầu thủ không đi xuyên nhau
    const [a, c] = g.p, dd = c.x - a.x; if (Math.abs(dd) < 2 * R && Math.abs(a.y - c.y) < 2 * R) { const o = (2 * R - Math.abs(dd)) / 2 * Math.sign(dd || 1); a.x -= o; c.x += o; }
    const b = g.b, n = 3;
    for (let k = 0; k < n; k++) { const h = dt / n; b.vy += G * 0.7 * h; b.x += b.vx * h; b.y += b.vy * h; b.r += b.vx * h * 0.05;
      if (b.y > GY - BR) { b.y = GY - BR; b.vy = -Math.abs(b.vy) * 0.62; b.vx *= 0.96; } if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy); }
      // xà ngang và cột
      for (const s of [0, 1]) { const gx = s ? W - GW : GW, top = GY - GH; if (Math.abs(b.y - top) < BR && (s ? b.x > gx - BR : b.x < gx + BR)) { b.vy = -Math.abs(b.vy) * 0.7 * (b.y < top ? 1 : -1); b.y = b.y < top ? top - BR : top + BR; } }
      if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); } if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); }
      if (b.y < GY - GH) { if (b.x < GW + BR) { b.x = GW + BR; b.vx = Math.abs(b.vx); } if (b.x > W - GW - BR) { b.x = W - GW - BR; b.vx = -Math.abs(b.vx); } }
      for (const p of g.p) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy); if (d < R + BR && d > 0) { const nx = dx / d, ny = dy / d; b.x = p.x + nx * (R + BR); b.y = p.y + ny * (R + BR); const rv = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny; if (rv < 0) { b.vx -= 1.7 * rv * nx; b.vy -= 1.7 * rv * ny; } if (ny < -0.6) api.sound.tone(420, 0.03, 'triangle', 0.08); } }
      const sp = Math.hypot(b.vx, b.vy); if (sp > 900) { b.vx *= 900 / sp; b.vy *= 900 / sp; }
      if (b.x < GW && b.y > GY - GH) { g.serve = 0; api.P.burst(GW / 2, b.y, '#e8536f', 22, 160, 0); return api.point(1, T('VÀO!', 'GOAL!')); }
      if (b.x > W - GW && b.y > GY - GH) { g.serve = 1; api.P.burst(W - GW / 2, b.y, '#7b68c8', 22, 160, 0); if (api.cpu() && g.p[0].y < GY - R - 40) Hub.unlock('header'); return api.point(0, T('VÀO!', 'GOAL!')); } }
  },
  ai(g, dt, L = 5) { const me = g.p[1], b = g.b, behind = b.x + 30; let tx = b.x > W / 2 - 60 ? behind : Math.max(W / 2 + 40, b.x + 140); tx = Math.min(W - GW - R, tx);
    const dx = tx - me.x, near = Math.hypot(b.x - me.x, b.y - me.y) < 70;
    return { x: Math.abs(dx) > 8 ? Math.sign(dx) * Math.min(1, Math.abs(dx) / 50) * (0.72 + 0.03 * L) : 0, y: near && b.y < me.y - 20 && Math.random() < 0.08 + 0.02 * L ? -1 : 0, a: near && b.x < me.x + 10 && Math.random() < 0.12 + 0.035 * L };
  },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#cfe8ff'); sky.addColorStop(1, '#eaf6ff'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d6cdea'; for (let k = 0; k < 30; k++) { ctx.beginPath(); ctx.arc(k * 21 + 8, 120 + (k % 3) * 6, 9, 0, 7); ctx.fill(); } ctx.fillStyle = '#c3b8de'; ctx.fillRect(0, 128, W, 40);
    ctx.fillStyle = '#7fcf8e'; ctx.fillRect(0, GY, W, H - GY); ctx.fillStyle = '#8bd89a'; for (let x = 0; x < W; x += 60) ctx.fillRect(x, GY, 30, H - GY);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2, GY); ctx.lineTo(W / 2, H); ctx.stroke();
    for (const s of [0, 1]) { const x0 = s ? W - GW : 0; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x0, GY - GH, GW, GH); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); for (let k = 0; k < GH; k += 10) { ctx.moveTo(x0, GY - k); ctx.lineTo(x0 + GW, GY - k); } for (let k = 0; k < GW; k += 10) { ctx.moveTo(x0 + k, GY - GH); ctx.lineTo(x0 + k, GY); } ctx.stroke(); ctx.fillStyle = s ? '#e8536f' : '#7b68c8'; ctx.fillRect(s ? x0 - 4 : x0 + GW - 4, GY - GH - 4, 8, GH + 4); ctx.fillRect(x0, GY - GH - 4, GW, 6); }
    g.p.forEach((p, i) => { const c = i ? '#e8536f' : '#7b68c8';
      ctx.fillStyle = c; ctx.fillRect(p.x - 10, p.y + R - 8, 20, 12); const kick = g.kick[i] > 0.1; ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.ellipse(p.x + p.f * (kick ? 22 : 8), p.y + R + (kick ? -2 : 4), 11, 5, kick ? -p.f * 0.5 : 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe0c8'; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 7); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x, p.y - 4, R, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(p.x + p.f * 10, p.y + 2, 3.5, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(p.x + p.f * 14, p.y + 10, 4, 0, 7); ctx.fill(); });
    const b = g.b; { const sp = Math.hypot(b.vx || 0, b.vy || 0); if (sp > 200) { ctx.save(); ctx.globalAlpha = Math.min(0.35, sp / 2400); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05); ctx.stroke(); ctx.restore(); } } ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, BR, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566; ctx.moveTo(Math.cos(a) * 5 + 3, Math.sin(a) * 5); ctx.arc(Math.cos(a) * 5, Math.sin(a) * 5, 3, 0, 7); } ctx.fill(); ctx.restore();
  }
});
