// Kéo Co – chạm liên tục để kéo dây về phía mình. Chạm đúng lúc vạch nhịp nằm trong vùng xanh để kéo mạnh gấp ba.
import { duel, Hub, T, text } from './duel.js';
const W = 360, H = 600;
duel({
  W, H, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Mỗi người chạm nửa màn của mình · P1 Space · P2 Enter', 'Each player taps their half · P1 Space · P2 Enter') : T('Chạm thật nhanh, đúng nhịp xanh để kéo mạnh', 'Tap fast – hit the green zone for a big pull')),
  init: () => ({ x: 0, v: 0, ph: [0, 0.5], fx: [], ai: 0, t: 0, perfect: [0, 0] }),
  round(g) { g.x = 0; g.v = 0; g.t = 0; g.ph = [0, 0.5]; g.perfect = [0, 0]; },
  update(dt, g, ctl, api) {
    g.t += dt; const rate = 1.1 + Math.min(1.2, g.t * 0.04);
    for (let i = 0; i < 2; i++) { g.ph[i] = (g.ph[i] + dt * rate) % 1; if (ctl[i].a) { const z = Math.abs(g.ph[i] - 0.5) < 0.12, pow = z ? 3 : 1; g.v += (i ? -1 : 1) * pow * 0.055; if (z) { g.perfect[i]++; api.P.text(W / 2 + (i ? 60 : -60), i ? 130 : H - 130, T('Chuẩn!', 'Perfect!'), '#3fb47a'); if (!i && g.perfect[0] >= 10 && api.cpu()) Hub.unlock('rhythm'); } api.sound.tone(z ? 660 : 420, 0.04, 'triangle', 0.08); } }
    g.v *= Math.exp(-2.5 * dt); g.x += g.v * dt * 3; g.x += (Math.random() - 0.5) * 0.002;
    if (g.x > 1) return api.point(0, T('Kéo về!', 'Pulled!')); if (g.x < -1) return api.point(1, T('Kéo về!', 'Pulled!'));
  },
  ai(g, dt) { g.ai -= dt; let a = false; if (g.ai <= 0) { g.ai = 0.12 + Math.random() * 0.1; const z = Math.abs(g.ph[1] - 0.5) < 0.12; a = z || Math.random() < 0.45; } return { x: 0, y: 0, a }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#ffe2ea'); sky.addColorStop(0.5, '#fdf3e2'); sky.addColorStop(1, '#e6e0ff'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#9fd0f5'; ctx.fillRect(0, H / 2 - 40, W, 80); ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 6; k++) ctx.fillRect(((k * 70 + t * 30) % (W + 60)) - 30, H / 2 - 10 + (k % 2) * 16, 40, 4);
    const off = g.x * 200, cy = H / 2 + off;
    ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(W / 2, 60 + off); ctx.lineTo(W / 2, H - 60 + off); ctx.stroke();
    ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(W / 2 - 14, cy); ctx.lineTo(W / 2 + 14, cy - 10); ctx.lineTo(W / 2 + 14, cy + 10); ctx.fill();
    const team = (y, c, flip) => { for (let k = 0; k < 3; k++) { const yy = y + (flip ? -k * 36 : k * 36); ctx.fillStyle = '#fff'; ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(W / 2 + (k % 2 ? 16 : -16), yy, 15, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(W / 2 + (k % 2 ? 12 : -20), yy, 2.4, 0, 7); ctx.arc(W / 2 + (k % 2 ? 20 : -12), yy, 2.4, 0, 7); ctx.fill(); } };
    team(H - 120 + off, '#7b68c8', false); team(120 + off, '#e8536f', true);
    // vạch nhịp
    for (let i = 0; i < 2; i++) { const y = i ? 26 : H - 34, x0 = 40, w = W - 80; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(x0, y, w, 12, 6); ctx.fill(); ctx.fillStyle = '#8fe0b0'; ctx.fillRect(x0 + w * 0.38, y, w * 0.24, 12); const px = x0 + w * (i ? 1 - g.ph[i] : g.ph[i]); ctx.fillStyle = i ? '#e8536f' : '#7b68c8'; ctx.fillRect(px - 3, y - 4, 6, 20); }
    ctx.fillStyle = 'rgba(53,45,92,.25)'; ctx.fillRect(0, H / 2 + 200, W, 3); ctx.fillRect(0, H / 2 - 200, W, 3);
  }
});
