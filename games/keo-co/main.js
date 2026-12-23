// Kéo Co – chạm liên tục để kéo dây về phía mình. Chạm đúng lúc vạch nhịp nằm trong vùng xanh để kéo mạnh gấp ba.
import { duel, Hub, T, text } from './duel.js';
const W = 360, H = 600;
let BG = null;
duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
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
  ai(g, dt, L = 5) { g.ai -= dt; let a = false; if (g.ai <= 0) { g.ai = Math.max(0.07, 0.2 - 0.012 * L) + Math.random() * 0.08; // [w21] bậc cao kéo dồn dập hơn
 const z = Math.abs(g.ph[1] - 0.5) < 0.12; a = z || Math.random() < 0.45; } return { x: 0, y: 0, a }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#ffd9e3'); BG.addColorStop(0.5, '#fdf3e2'); BG.addColorStop(1, '#ddd6ff'); }
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    // cỏ hai bên sân + hố bùn nước ở giữa
    ctx.fillStyle = 'rgba(120,190,120,.25)'; for (let k = 0; k < 26; k++) { const gx = (k * 53) % W, gy = (k * 97) % H; if (Math.abs(gy - H / 2) < 60) continue; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7); ctx.lineTo(gx + 1, gy - 2); ctx.lineTo(gx + 4, gy - 8); ctx.lineTo(gx + 3, gy); ctx.fill(); }
    ctx.fillStyle = '#8a6a4a'; ctx.beginPath(); ctx.ellipse(W / 2, H / 2, W * 0.62, 48, 0, 0, 7); ctx.fill();
    const wg = ctx.createLinearGradient(0, H / 2 - 40, 0, H / 2 + 40); wg.addColorStop(0, '#8fcaf0'); wg.addColorStop(1, '#5fa6dc'); ctx.fillStyle = wg; ctx.beginPath(); ctx.ellipse(W / 2, H / 2, W * 0.58, 40, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 6; k++) ctx.fillRect(((k * 70 + t * 30) % (W + 60)) - 30, H / 2 - 12 + (k % 2) * 16, 34, 3);
    // vạch thắng
    for (const [yy, c] of [[H / 2 + 200, '#7b68c8'], [H / 2 - 200, '#e8536f']]) { ctx.setLineDash([10, 8]); ctx.strokeStyle = c; ctx.globalAlpha = 0.55; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(10, yy); ctx.lineTo(W - 10, yy); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    const off = g.x * 200, cy = H / 2 + off, lean = Math.max(-1, Math.min(1, g.v * 3));
    // dây thừng xoắn
    ctx.strokeStyle = '#a87650'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(W / 2, 54 + off); ctx.lineTo(W / 2, H - 54 + off); ctx.stroke();
    ctx.strokeStyle = '#d6a878'; ctx.lineWidth = 2; ctx.beginPath(); for (let yy = 56 + off; yy < H - 56 + off; yy += 9) { ctx.moveTo(W / 2 - 4, yy); ctx.lineTo(W / 2 + 4, yy + 6); } ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(W / 2 + 3, cy - 2); ctx.lineTo(W / 2 + 26, cy - 12); ctx.lineTo(W / 2 + 26, cy + 8); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W / 2, cy, 4, 0, 7); ctx.fill();
    // hai đội: người ngả ra sau khi kéo, chân trụ, tay nắm dây
    const team = (y, c, dk, flip, pull) => { const dir = flip ? -1 : 1; for (let k = 2; k >= 0; k--) { const yy = y + dir * k * 38, side = k % 2 ? 1 : -1, bx = W / 2 + side * 22, lb = (flip ? -pull : pull) * 6 + Math.sin(t * 9 + k) * Math.abs(pull) * 1.5;
        const fy = yy + dir * 15, by = yy + dir * lb * 0.35, hy = yy - dir * 11 + dir * lb * 0.8;
        ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(bx, fy + dir * 3, 14, 5, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = dk; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx - 3, by); ctx.lineTo(bx - 7, fy); ctx.moveTo(bx + 3, by); ctx.lineTo(bx + 7, fy); ctx.stroke();
        ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(bx - 9, by - 8, 18, 16, 7); ctx.fill();
        ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx, by - dir * 4); ctx.lineTo(W / 2 + side * 3, by - dir * 8); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = '#fff'; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, hy, 11, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(bx - 4, hy - dir * 1, 1.9, 0, 7); ctx.arc(bx + 4, hy - dir * 1, 1.9, 0, 7); ctx.fill();
        if (Math.abs(pull) > 0.4) { ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(bx - 3, hy + dir * 5); ctx.lineTo(bx + 3, hy + dir * 5); ctx.stroke(); } else { ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(bx - 6, hy + dir * 3, 2, 0, 7); ctx.arc(bx + 6, hy + dir * 3, 2, 0, 7); ctx.fill(); } } };
    team(H - 120 + off, '#7b68c8', '#4f3d9e', false, Math.max(0, lean)); team(120 + off, '#e8536f', '#a8314c', true, Math.max(0, -lean));
    // vạch nhịp to, rõ – vùng xanh phát sáng khi kim nằm trong
    for (let i = 0; i < 2; i++) { const y = i ? 22 : H - 38, x0 = 30, w = W - 60, ph = g.ph[i], inZ = Math.abs(ph - 0.5) < 0.12;
      ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.roundRect(x0, y, w, 16, 8); ctx.fill(); ctx.fillStyle = inZ ? '#3fb47a' : '#8fe0b0'; ctx.beginPath(); ctx.roundRect(x0 + w * 0.38, y + 2, w * 0.24, 12, 6); ctx.fill();
      const px = x0 + w * (i ? 1 - ph : ph); ctx.fillStyle = i ? '#e8536f' : '#7b68c8'; ctx.beginPath(); ctx.roundRect(px - 4, y - 5, 8, 26, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(px - 1, y - 2, 2, 20); }
  }
});
