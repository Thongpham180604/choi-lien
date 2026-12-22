// Xe Điện Đụng – hai xe điện trong sân. Húc vào hông hoặc đuôi xe đối thủ để làm vỡ bóng bay (mỗi xe 3 quả). Húc đầu vào nhau thì cả hai bật lại. Chạm để tăng tốc.
import { duel, Hub, T } from './duel.js';
let W = 360; const H = 600, M = 22, CR = 19, COL = ['#7b68c8', '#e8536f'];
duel({
  wide: 800, resize(w) { W = w; }, /* [w20] sân rộng theo màn hình */
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo theo hướng muốn chạy · chạm để tăng tốc · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag where you want to drive · tap for turbo · P1 W A S D + Space · P2 arrows + Enter') : T('Húc vào hông hoặc đuôi xe máy để làm vỡ 3 quả bóng!', 'Ram the CPU\'s side or back to pop its 3 balloons!')),
  init: () => ({ c: [] }),
  round(g) { g.c = [{ x: W / 2, y: H - 120, a: -Math.PI / 2, v: 0, hp: 3, turbo: 0, cd: 0, inv: 0, spin: 0 }, { x: W / 2, y: 120, a: Math.PI / 2, v: 0, hp: 3, turbo: 0, cd: 0, inv: 0, spin: 0 }]; g.time = 0; },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.time += dt;
    g.c.forEach((c, i) => { const k = ctl[i]; c.turbo -= dt; c.cd -= dt; c.inv -= dt; c.spin -= dt;
      const m = Math.hypot(k.x, k.y); if (c.spin <= 0 && m > 0.2) { const want = Math.atan2(k.y, k.x); let d = want - c.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        const back = Math.abs(d) > 2.4; if (back) { c.v -= 260 * dt; } else { c.a += Math.max(-1, Math.min(1, d * 3)) * 4 * dt; c.v += 330 * m * dt * (Math.abs(d) < 1.2 ? 1 : 0.4); } }
      if (c.spin > 0) c.a += 9 * dt;
      if (k.a && c.cd <= 0) { c.turbo = 0.6; c.cd = 2.2; api.sound.tone(420, 0.1, 'sawtooth', 0.05); }
      const mx = c.turbo > 0 ? 330 : 200; c.v = Math.max(-110, Math.min(mx, c.v)); c.v *= Math.exp(-0.9 * dt);
      c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt;
      if (c.x < M + CR) { c.x = M + CR; c.v *= -0.5; } if (c.x > W - M - CR) { c.x = W - M - CR; c.v *= -0.5; } if (c.y < M + CR) { c.y = M + CR; c.v *= -0.5; } if (c.y > H - M - CR) { c.y = H - M - CR; c.v *= -0.5; } });
    const [a, b] = g.c, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < CR * 2 && d > 0) { const nx = dx / d, ny = dy / d, ov = CR * 2 - d; a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      const fa = Math.cos(a.a) * nx + Math.sin(a.a) * ny, fb = -(Math.cos(b.a) * nx + Math.sin(b.a) * ny); // > 0: mũi xe hướng vào đối thủ
      const sa = a.v * Math.max(0, fa), sb = b.v * Math.max(0, fb);
      const hit = (att, def, s, faceDef) => { if (def.inv > 0 || s < 70) return false; if (faceDef > 0.55) return false; def.hp--; def.inv = 0.9; def.spin = 0.45; api.P.burst(def.x, def.y - 20, COL[g.c.indexOf(def)], 14, 160, 60); api.sound.tone(1300, 0.06, 'square', 0.07); Hub.vibrate && Hub.vibrate(30); return true; };
      // mặt xe bị húc có hướng về kẻ húc không (húc đầu)?
      const faceB = fb, faceA = fa;
      let any = false; if (sa > sb) any = hit(a, b, sa, faceB); else any = hit(b, a, sb, faceA);
      if (!any && (sa > 60 || sb > 60)) api.sound.tone(240, 0.06, 'square', 0.05);
      const push = 120 + Math.max(sa, sb) * 0.6; a.x -= nx * 6; b.x += nx * 6; a.v = -push * 0.5 * Math.max(0.3, fa); b.v = -push * 0.5 * Math.max(0.3, fb);
      if (any && api.cpu() && sa > sb && a.turbo > 0) Hub.unlock('turbo'); }
    for (let i = 0; i < 2; i++) if (g.c[i].hp <= 0) { if (api.cpu() && i === 1 && g.c[0].hp === 3) Hub.unlock('clean'); return api.point(1 - i, T('Vỡ hết bóng!', 'All popped!')); }
  },
  ai(g) { const me = g.c[1], op = g.c[0]; if (!me) return null; const lv = g.lv || 1;
    // chọn điểm tấn công: đuôi hoặc hai hông đối thủ (bỏ điểm nằm ngoài sân), tới gần thì lao thẳng vào thân xe
    const off = 34 + lv * 2, cands = [[-Math.cos(op.a), -Math.sin(op.a)], [-Math.sin(op.a), Math.cos(op.a)], [Math.sin(op.a), -Math.cos(op.a)]].map(([ux, uy]) => [op.x + ux * off, op.y + uy * off]).filter(([x, y]) => x > M + CR && x < W - M - CR && y > M + CR && y < H - M - CR);
    let [tx, ty] = cands.length ? cands.sort((p, q) => Math.hypot(p[0] - me.x, p[1] - me.y) - Math.hypot(q[0] - me.x, q[1] - me.y))[0] : [op.x, op.y]; if (Math.hypot(tx - me.x, ty - me.y) < 30) { tx = op.x; ty = op.y; }
    let dx = tx - me.x, dy = ty - me.y; const d = Math.hypot(dx, dy) || 1;
    const opAim = (Math.cos(op.a) * (me.x - op.x) + Math.sin(op.a) * (me.y - op.y)) / (Math.hypot(me.x - op.x, me.y - op.y) || 1);
    if (opAim > 0.8 && d < 170 && op.v > 120 && Math.random() < 0.4 + lv * 0.05) { const px = -Math.sin(op.a), py = Math.cos(op.a); return { x: px, y: py, a: false }; }
    const aimMe = (Math.cos(me.a) * dx + Math.sin(me.a) * dy) / d; return { x: dx / d, y: dy / d, a: aimMe > 0.9 && d < 160 && Math.random() < 0.05 + lv * 0.02 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#2e2646'; ctx.fillRect(0, 0, W, H); for (let k = 0; k < 14; k++) { const x = (k % 2 ? W - 8 : 8), y = 30 + k * 40; ctx.fillStyle = ['#f2c14e', '#e8536f', '#5ad8d0', '#7b68c8'][(k + ((t * 4) | 0)) % 4]; ctx.beginPath(); ctx.arc(x, y + (k % 2) * 20, 3.5, 0, 7); ctx.fill(); } // đèn nhấp nháy viền
    ctx.fillStyle = '#cbbfe6'; ctx.beginPath(); ctx.roundRect(M - 8, M - 8, W - 2 * M + 16, H - 2 * M + 16, 26); ctx.fill(); const fl = ctx.createLinearGradient(0, M, 0, H - M); fl.addColorStop(0, '#dcd3f2'); fl.addColorStop(1, '#c8bce8'); ctx.fillStyle = fl; ctx.beginPath(); ctx.roundRect(M, M, W - 2 * M, H - 2 * M, 20); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(M, M, W - 2 * M, H - 2 * M, 20); ctx.clip(); for (let y = M, r = 0; y < H; y += 40, r++) for (let x = M + (r % 2) * 40; x < W; x += 80) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y, 40, 40); } const sh = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 320); sh.addColorStop(0, 'rgba(255,255,255,.25)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = sh; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 6; ctx.setLineDash([14, 10]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.roundRect(M - 3, M - 3, W - 2 * M + 6, H - 2 * M + 6, 22); ctx.stroke(); ctx.setLineDash([]);
    g.c.forEach((c, i) => { if (!c) return; ctx.fillStyle = 'rgba(30,20,60,.28)'; ctx.beginPath(); ctx.ellipse(c.x + 3, c.y + 6, CR + 6, CR - 2, 0, 0, 7); ctx.fill(); /* vòng sạc tăng tốc: đầy = sẵn sàng */ const ch = c.cd <= 0 ? 1 : 1 - c.cd / 2.2; ctx.strokeStyle = c.cd <= 0 ? 'rgba(242,193,78,' + (0.55 + Math.sin(t * 8) * 0.25).toFixed(3) + ')' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c.x, c.y, CR + 9, -Math.PI / 2, -Math.PI / 2 + 6.283 * ch); ctx.stroke(); });
    g.c.forEach((c, i) => { if (!c) return; ctx.save(); ctx.translate(c.x, c.y); if (c.inv > 0 && Math.floor(t * 20) % 2) ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#9aa0b5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -40); ctx.stroke(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(0, -42, 3, 0, 7); ctx.fill();
      ctx.rotate(c.a); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.roundRect(-CR - 4, -CR + 2, (CR + 4) * 2, (CR - 2) * 2, 12); ctx.fill(); const cg = ctx.createLinearGradient(0, -CR, 0, CR); cg.addColorStop(0, '#fff'); cg.addColorStop(0.3, COL[i]); cg.addColorStop(1, i ? '#a8304a' : '#4a3a9a'); ctx.fillStyle = cg; ctx.beginPath(); ctx.roundRect(-CR, -CR + 5, CR * 2, (CR - 5) * 2, 10); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-3, 0, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(1, -3, 1.8, 0, 7); ctx.arc(1, 3, 1.8, 0, 7); ctx.fill();
      ctx.fillStyle = '#f2c14e'; ctx.fillRect(CR - 2, -10, 5, 20); if (c.turbo > 0) { ctx.fillStyle = 'rgba(242,193,78,.8)'; ctx.beginPath(); ctx.moveTo(-CR - 4, -6); ctx.lineTo(-CR - 18 - Math.random() * 8, 0); ctx.lineTo(-CR - 4, 6); ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
      for (let k = 0; k < 3; k++) { const bx = c.x - 14 + k * 14, by = c.y - 36 - (k === 1 ? 6 : 0) + Math.sin(t * 3 + k) * 2; ctx.strokeStyle = 'rgba(53,45,92,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(c.x, c.y - 10); ctx.lineTo(bx, by + 7); ctx.stroke();
        ctx.fillStyle = k < c.hp ? (['#f2c14e', COL[i], '#3fb47a'][k]) : 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.ellipse(bx, by, 6, 8, 0, 0, 7); ctx.fill(); } });
  }
});
