// Thả Diều Chọi – hai con diều trên trời. Lướt nhanh cắt ngang dây diều đối thủ để cắt đứt; diều chạm đất là thua hiệp.
import { duel, Hub, T } from './duel.js';
import { baked, glow } from './kit.js';
const W = 640, H = 360, GY = H - 34, ANC = [[110, GY - 4], [530, GY - 4]], LEN = 470, COL = ['#7b68c8', '#e8536f'];
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1; let u = ((px - ax) * vx + (py - ay) * vy) / l; u = Math.max(0, Math.min(1, u)); const x = ax + vx * u - px, y = ay + vy * u - py; return [Math.hypot(x, y), u]; }
const SKY = baked(640, 360, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#bfe3ff'); sky.addColorStop(1, '#fdf1e2'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const sg = c.createRadialGradient(W - 80, 60, 20, W - 80, 60, 160); sg.addColorStop(0, 'rgba(255,240,200,.45)'); sg.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = sg; c.fillRect(0, 0, W, H);
});
const LAND = baked(640, 360, (c) => {
    c.fillStyle = 'rgba(255,230,160,.6)'; c.beginPath(); c.arc(W - 80, 60, 28, 0, 7); c.fill(); c.fillStyle = 'rgba(255,240,200,.25)'; c.beginPath(); c.arc(W - 80, 60, 46, 0, 7); c.fill();
    // đồi xa và hàng cây làng quê
    c.fillStyle = '#b9dcb0'; c.beginPath(); c.moveTo(0, GY); for (let x = 0; x <= W; x += 40) c.lineTo(x, GY - 34 - Math.sin(x * 0.012) * 22 - Math.sin(x * 0.031) * 8); c.lineTo(W, GY); c.fill();
    c.fillStyle = '#8cc487'; for (let x = 10; x < W; x += 46) { const h = 18 + ((x * 7) % 13); c.beginPath(); c.ellipse(x, GY - h * 0.6, 12, h * 0.7, 0, 0, 7); c.fill(); }
    c.lineCap = 'round'; for (const x of [230, 300, 420]) { const top = GY - 58; c.strokeStyle = '#8a6a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, GY); c.quadraticCurveTo(x + 6, GY - 30, x + 4, top); c.stroke(); c.strokeStyle = '#5f9f5b'; c.lineWidth = 3; for (let j = 0; j < 6; j++) { const d = j < 3 ? -1 : 1, k = j % 3; c.beginPath(); c.moveTo(x + 4, top); c.quadraticCurveTo(x + 4 + d * (10 + k * 6), top - 12 + k * 6, x + 4 + d * (18 + k * 6), top + 4 + k * 8); c.stroke(); } } c.lineCap = 'butt'; // hàng cau
    c.fillStyle = '#9fd49a'; c.fillRect(0, GY, W, H - GY); c.fillStyle = '#86c482'; for (let x = 0; x < W; x += 18) { c.beginPath(); c.moveTo(x, GY); c.lineTo(x + 5, GY - 7); c.lineTo(x + 10, GY); c.fill(); }
    c.fillStyle = 'rgba(60,110,60,.25)'; c.fillRect(0, GY, W, 3); for (let x = 0; x < W; x += 7) { c.fillStyle = 'rgba(255,255,255,' + (0.05 + (x * 13 % 7) / 70) + ')'; c.fillRect(x, GY + 8 + (x * 17 % 20), 2, 2); }
});
duel({
  W, H, split: 'lr', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo để lượn · chạm để giật dây lao nhanh · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to glide · tap to jerk the line · P1 W A S D + Space · P2 arrows + Enter') : T('Lao thật nhanh cắt ngang dây diều máy!', 'Swoop fast across the CPU\'s line to cut it!')),
  init: () => ({ k: [], clouds: Array.from({ length: 5 }, (_, i) => ({ x: i * 150, y: 30 + (i * 37) % 120, s: 0.6 + (i % 3) * 0.3 })) }),
  round(g) { g.k = [{ x: 220, y: 120, vx: 0, vy: 0, boost: 0, cd: 0, cut: false, tail: [] }, { x: 420, y: 120, vx: 0, vy: 0, boost: 0, cd: 0, cut: false, tail: [] }]; g.wind = 0; g.wt = 0; g.time = 0; },
  idle(dt, g) { g.clouds.forEach((c) => { c.x += c.s * 12 * dt; if (c.x > W + 80) c.x = -80; }); },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.time += dt; g.wt -= dt; if (g.wt <= 0) { g.wt = 2 + Math.random() * 3; g.wind = (Math.random() - 0.5) * (60 + g.time * 4); }
    g.clouds.forEach((c) => { c.x += c.s * 12 * dt; if (c.x > W + 80) c.x = -80; });
    g.k.forEach((k, i) => { const c = ctl[i]; k.cd -= dt; k.boost -= dt;
      if (c.a && k.cd <= 0) { k.boost = 0.35; k.cd = 1; let ux = c.x, uy = c.y; if (Math.hypot(ux, uy) < 0.2) { ux = 0; uy = -1; } const n = Math.hypot(ux, uy); k.vx += ux / n * 260; k.vy += uy / n * 260; api.sound.tone(660, 0.05, 'sine', 0.06); }
      const acc = k.boost > 0 ? 900 : 520; k.vx += (c.x * acc + g.wind) * dt; k.vy += (c.y * acc + 70) * dt; // trọng lực nhẹ
      const f = Math.exp(-1.6 * dt); k.vx *= f; k.vy *= f; const mx = k.boost > 0 ? 420 : 260, v = Math.hypot(k.vx, k.vy); if (v > mx) { k.vx *= mx / v; k.vy *= mx / v; }
      k.x += k.vx * dt; k.y += k.vy * dt;
      const [ax, ay] = ANC[i], dx = k.x - ax, dy = k.y - ay, d = Math.hypot(dx, dy); if (d > LEN) { k.x = ax + dx / d * LEN; k.y = ay + dy / d * LEN; const r = (k.vx * dx + k.vy * dy) / d; if (r > 0) { k.vx -= dx / d * r; k.vy -= dy / d * r; } }
      if (k.x < 14) { k.x = 14; k.vx = Math.abs(k.vx) * 0.4; } if (k.x > W - 14) { k.x = W - 14; k.vx = -Math.abs(k.vx) * 0.4; } if (k.y < 14) { k.y = 14; k.vy = Math.abs(k.vy) * 0.4; }
      k.tail.unshift([k.x, k.y + 14]); if (k.tail.length > 10) k.tail.pop(); });
    // cắt dây: diều nhanh lướt qua dây đối thủ
    for (let i = 0; i < 2; i++) { const k = g.k[i], o = g.k[1 - i], sp = Math.hypot(k.vx, k.vy), [ax, ay] = ANC[1 - i];
      const [dd, u] = segDist(k.x, k.y, ax, ay, o.x, o.y); if (dd < 9 && u < 0.92 && u > 0.05) { const osp = Math.hypot(o.vx, o.vy);
        if (sp > 170 && sp > osp * 0.9) { o.cut = true; api.P.burst(k.x, k.y, '#fff', 18, 160, 60); api.P.ring(k.x, k.y, COL[i], 50, 0.5); api.P.spark(k.x, k.y, '#f2c14e', 10, 240); api.sound.tone(1300, 0.08, 'sawtooth', 0.06); if (api.cpu() && i === 0 && g.time < 8) Hub.unlock('quick'); return api.point(i, T('Cắt đứt dây!', 'Line cut!')); }
        else { k.vx *= -0.3; k.vy *= -0.3; } } }
    for (let i = 0; i < 2; i++) if (g.k[i].y > GY - 10) { api.P.burst(g.k[i].x, GY, COL[i], 14, 120, 200); if (api.cpu() && i === 1) Hub.unlock('ground'); return api.point(1 - i, T('Diều rơi!', 'Kite down!')); }
  },
  ai(g) { const me = g.k[1], op = g.k[0]; if (!me) return null; const lv = g.lv || 1, [ax, ay] = ANC[0];
    if (me.y > GY - 90) return { x: 0, y: -1, a: me.y > GY - 50 };
    // mục tiêu: một điểm trên dây đối thủ, tiếp cận từ phía trên rồi bổ nhào cắt ngang
    const u = 0.45 + 0.1 * Math.sin(performance.now() / 900), px = ax + (op.x - ax) * u, py = ay + (op.y - ay) * u;
    const above = me.y < py - 30, dx = px - me.x, dy = py - me.y, d = Math.hypot(dx, dy) || 1;
    // né: đối thủ đang lao vào dây mình
    const [od] = segDist(op.x, op.y, ANC[1][0], ANC[1][1], me.x, me.y); const osp = Math.hypot(op.vx, op.vy);
    if (od < 60 && osp > 150 && Math.random() < 0.3 + lv * 0.06) return { x: (me.x - op.x) > 0 ? 1 : -1, y: -0.7, a: lv > 3 && Math.random() < 0.2 };
    if (!above && d < 220) return { x: Math.sign(dx) * 0.3, y: -1, a: false };
    return { x: dx / d, y: dy / d, a: d < 120 + lv * 6 && me.cd <= 0 && Math.random() < 0.1 + lv * 0.03 }; },
  onEnd(i, mode, wins) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    SKY(ctx);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; g.clouds.forEach((c) => { ctx.beginPath(); ctx.ellipse(c.x, c.y, 40 * c.s + 10, 14 * c.s + 6, 0, 0, 7); ctx.ellipse(c.x + 22, c.y - 8, 24 * c.s + 6, 12 * c.s + 5, 0, 0, 7); ctx.fill(); });
    LAND(ctx);
    for (let i = 0; i < 2; i++) { const k = g.k[i]; if (k && k.y > GY - 90) { ctx.fillStyle = 'rgba(232,83,111,' + (0.25 * (1 - (GY - k.y) / 90)).toFixed(3) + ')'; ctx.fillRect(k.x - 40, GY - 4, 80, 6); } }
    if (g.wind && Math.abs(g.wind) > 20) { ctx.globalAlpha = 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { const y = 60 + k * 50, x = ((t * g.wind * 2 + k * 170) % (W + 100) + W + 100) % (W + 100) - 50; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sign(g.wind) * 30, y); ctx.stroke(); } ctx.globalAlpha = 1; }
    g.k.forEach((k, i) => { if (!k) return; const [ax, ay] = ANC[i];
      // người thả diều
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ax, ay - 10, 12, 0, 7); ctx.fill(); ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.arc(ax, ay - 10, 12, 0, Math.PI); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(ax - 4, ay - 14, 1.8, 0, 7); ctx.arc(ax + 4, ay - 14, 1.8, 0, 7); ctx.fill();
      // dây chùng
      ctx.strokeStyle = 'rgba(53,45,92,.55)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(ax, ay - 14); ctx.quadraticCurveTo((ax + k.x) / 2, (ay + k.y) / 2 + 18, k.x, k.y); ctx.stroke();
      ctx.strokeStyle = COL[i]; ctx.lineWidth = 2; ctx.beginPath(); k.tail.forEach(([x, y], j) => (j ? ctx.lineTo(x + Math.sin(t * 8 + j) * 3, y + j * 2) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(Math.max(-0.6, Math.min(0.6, k.vx / 400))); if (Math.hypot(k.vx, k.vy) > 170) glow(ctx, 0, 0, 30, k.boost > 0 ? '#f2c14e' : '#ffffff', 0.7); if (k.boost > 0) { ctx.strokeStyle = 'rgba(242,193,78,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.stroke(); }
      ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.moveTo(3, -15); ctx.lineTo(17, 3); ctx.lineTo(3, 19); ctx.lineTo(-11, 3); ctx.closePath(); ctx.fill(); ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(14, 0); ctx.lineTo(0, 16); ctx.lineTo(-14, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(14, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 16); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.stroke(); ctx.restore(); });
  }
});
