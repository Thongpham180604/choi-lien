// Đấu Con Quay – hai con quay trong lòng chảo. Kéo để lái, chạm để lao tới (tốn vòng quay). Văng khỏi chảo hoặc hết vòng quay là thua hiệp.
import { duel, Hub, T, icon } from './duel.js';
const GC = {}; // gradient tĩnh: tạo một lần, không cấp phát mỗi khung hình
let W = 360, CX = W / 2; const H = 600, CY = H / 2, R = 160, TR = 20;
const COL = ['#7b68c8', '#e8536f'];
duel({
  wide: 1000, resize(w) { W = w; CX = w / 2; for (const k in GC) delete GC[k]; }, /* [w20] sân rộng theo màn hình */
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo để lái · chạm để lao tới · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to steer · tap to dash · P1 W A S D + Space · P2 arrows + Enter') : T('Kéo để lái, chạm để lao · đẩy máy văng khỏi chảo!', 'Drag to steer, tap to dash · knock the CPU out!')),
  init: () => ({ t: [], hits: 0 }),
  round(g) { g.t = [{ x: CX, y: CY + 90, vx: 0, vy: 0, sp: 100, a: 0, cd: 0, fl: 0 }, { x: CX, y: CY - 90, vx: 0, vy: 0, sp: 100, a: 0, cd: 0, fl: 0 }]; g.spark = []; g.time = 0; },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.time += dt;
    g.t.forEach((o, i) => { const c = ctl[i]; o.cd -= dt; o.fl -= dt; o.a += dt * (8 + o.sp * 0.25);
      o.vx += c.x * 520 * dt; o.vy += c.y * 520 * dt;
      // lòng chảo kéo nhẹ về giữa
      const dx = CX - o.x, dy = CY - o.y; o.vx += dx * 0.9 * dt; o.vy += dy * 0.9 * dt;
      if (c.a && o.cd <= 0 && o.sp > 8) { let ux = c.x, uy = c.y; const m = Math.hypot(ux, uy); if (m < 0.2) { const e = g.t[1 - i]; ux = e.x - o.x; uy = e.y - o.y; } const n = Math.hypot(ux, uy) || 1; o.vx += ux / n * 360; o.vy += uy / n * 360; o.sp -= 5; o.cd = 0.9; o.fl = 0.25; api.sound.tone(520, 0.06, 'triangle', 0.06); }
      const k = Math.exp(-1.1 * dt); o.vx *= k; o.vy *= k; const v = Math.hypot(o.vx, o.vy); if (v > 520) { o.vx *= 520 / v; o.vy *= 520 / v; }
      o.x += o.vx * dt; o.y += o.vy * dt;
      o.sp -= dt * (1.6 + g.time * 0.05); });
    // va chạm
    const [a, b] = g.t, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < TR * 2 && d > 0) { const nx = dx / d, ny = dy / d, ov = TR * 2 - d; a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      const va = a.vx * nx + a.vy * ny, vb = b.vx * nx + b.vy * ny, rel = va - vb;
      if (rel > 0) { const imp = rel * 1.15 + 60; a.vx -= nx * imp * (0.4 + b.sp / 250); a.vy -= ny * imp * (0.4 + b.sp / 250); b.vx += nx * imp * (0.4 + a.sp / 250); b.vy += ny * imp * (0.4 + a.sp / 250);
        const att = va > -vb ? 0 : 1, dmg = 2 + rel * 0.03; g.t[1 - att].sp -= dmg; g.t[att].sp -= dmg * 0.35;
        if (api.cpu() && att === 0 && rel > 350) Hub.unlock('smash');
        api.P.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#f2c14e', 10 + Math.min(14, rel / 30), 160, 0); api.sound.tone(300 + Math.min(600, rel), 0.05, 'square', 0.07); Hub.vibrate && Hub.vibrate(15); } }
    for (let i = 0; i < 2; i++) { const o = g.t[i];
      if (Math.hypot(o.x - CX, o.y - CY) > R + 6) { if (api.cpu() && i === 1) Hub.unlock('ringout'); api.P.burst(o.x, o.y, COL[i], 24, 220, 200); return api.point(1 - i, T('Văng khỏi chảo!', 'Ring out!')); }
      if (o.sp <= 0) { return api.point(1 - i, T('Hết vòng quay!', 'Spun out!')); } }
  },
  ai(g) { const me = g.t[1], op = g.t[0]; if (!me) return null; const lv = g.lv || 1;
    const dc = Math.hypot(me.x - CX, me.y - CY);
    if (dc > R * (0.62 + lv * 0.015)) { const n = dc || 1; return { x: (CX - me.x) / n, y: (CY - me.y) / n, a: false }; }
    let tx = op.x - me.x, ty = op.y - me.y; const d = Math.hypot(tx, ty) || 1;
    // đánh từ phía ngoài để đẩy đối thủ ra mép
    const ox = op.x - CX, oy = op.y - CY, on = Math.hypot(ox, oy) || 1;
    const gx = op.x - ox / on * 40 - me.x, gy = op.y - oy / on * 40 - me.y, gd = Math.hypot(gx, gy) || 1;
    const aggressive = me.sp > op.sp - 10 - lv * 2;
    if (!aggressive && d < 140) return { x: -tx / d, y: -ty / d, a: false };
    const dash = d < 120 + lv * 6 && me.cd <= 0 && Math.random() < 0.05 + lv * 0.02;
    return { x: gx / gd, y: gy / gd, a: dash }; },
  onEnd(i, mode, wins) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) { Hub.unlock('win'); if (wins[1] === 0) Hub.unlock('flawless'); } },
  draw(ctx, g, t) {
    const bg = GC.bg1 || (GC.bg1 = (() => { const bg = ctx.createRadialGradient(CX, CY, 60, CX, CY, 420); bg.addColorStop(0, '#5a4c96'); bg.addColorStop(1, '#2a2346'); return bg; })()); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1; for (let k = 0; k < 24; k++) { const a = k * 0.2618; ctx.beginPath(); ctx.moveTo(CX + Math.cos(a) * (R + 30), CY + Math.sin(a) * (R + 30)); ctx.lineTo(CX + Math.cos(a) * 420, CY + Math.sin(a) * 420); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(CX, CY + 14, R + 22, R + 18, 0, 0, 7); ctx.fill();
    const gr = GC.gr2 || (GC.gr2 = (() => { const gr = ctx.createRadialGradient(CX, CY, 20, CX, CY, R + 12); gr.addColorStop(0, '#fbf8ff'); gr.addColorStop(0.75, '#e4dcf5'); gr.addColorStop(1, '#c9bfe0'); return gr; })());
    const rim = GC.rim3 || (GC.rim3 = (() => { const rim = ctx.createLinearGradient(0, CY - R, 0, CY + R); rim.addColorStop(0, '#e3dcf7'); rim.addColorStop(1, '#8f80c4'); return rim; })()); ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(CX, CY, R + 14, 0, 7); ctx.fill(); ctx.fillStyle = '#f2c14e'; for (let k = 0; k < 16; k++) { const a = k * 0.3927 + t * 0.2; ctx.beginPath(); ctx.arc(CX + Math.cos(a) * (R + 7), CY + Math.sin(a) * (R + 7), 2.2, 0, 7); ctx.fill(); } ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(CX, CY, R, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(123,104,200,.25)'; ctx.lineWidth = 2; for (const r of [50, 100, 140]) { ctx.beginPath(); ctx.arc(CX, CY, r, 0, 7); ctx.stroke(); } const sh = GC.sh4 || (GC.sh4 = (() => { const sh = ctx.createRadialGradient(CX - 40, CY - 60, 10, CX, CY, R); sh.addColorStop(0, 'rgba(255,255,255,.5)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); return sh; })()); ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(CX, CY, R, 0, 7); ctx.fill();
    g.t.forEach((o, i) => { if (!o) return;
      ctx.save(); ctx.translate(o.x, o.y); ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.ellipse(3, 5, TR, TR * 0.8, 0, 0, 7); ctx.fill();
      if (o.fl > 0) { ctx.fillStyle = 'rgba(242,193,78,.45)'; ctx.beginPath(); ctx.arc(0, 0, TR + 8, 0, 7); ctx.fill(); }
      const wob = o.sp < 30 ? Math.sin(t * 20) * (30 - o.sp) * 0.012 : 0; ctx.rotate(o.a + wob);
      if (o.sp > 20) { ctx.strokeStyle = COL[i]; ctx.globalAlpha = 0.35; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, TR + 4, 0, 2.5); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, TR + 4, 3.14, 5.6); ctx.stroke(); ctx.globalAlpha = 1; }
      const tg = GC['tg' + i] || (GC['tg' + i] = (() => { const q = ctx.createRadialGradient(-6, -6, 2, 0, 0, TR); q.addColorStop(0, '#fff'); q.addColorStop(0.3, COL[i]); q.addColorStop(1, i ? '#a8304a' : '#4a3a9a'); return q; })()); ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(0, 0, TR, 0, 7); ctx.fill(); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, TR - 1, 0, 7); ctx.stroke();
      ctx.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, TR - 3, 0, 0.6); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill(); ctx.restore(); });
    // thanh vòng quay mỗi bên
    g.t.forEach((o, i) => { if (!o) return; ctx.save(); if (i) { ctx.translate(W, H); ctx.rotate(Math.PI); } const w = 200, x = (W - w) / 2, y = H - 26, f = Math.max(0, Math.min(1, o.sp / 100));
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.roundRect(x, y, w, 12, 6); ctx.fill(); ctx.fillStyle = f < 0.3 ? '#e8536f' : COL[i]; ctx.beginPath(); ctx.roundRect(x, y, w * f, 12, 6); ctx.fill();
      ctx.font = '800 11px system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(T('Vòng quay ', 'Spin ') + Math.max(0, Math.round(o.sp)), W / 2, y - 4); ctx.restore(); });
  }
});
