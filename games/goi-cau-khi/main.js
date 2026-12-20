// Đánh Gối Cầu Khỉ – hai người đứng trên khúc gỗ bắc qua suối. Giữ thăng bằng bằng cách nghiêng ngược lại, vụt gối cao/thấp; cúi để né đòn cao, nhảy để né đòn thấp. Ai rơi xuống suối thua hiệp.
import { duel, Hub, T, icon } from './duel.js';
const W = 640, H = 360, LOGY = 230, X = [262, 378], COL = ['#7b68c8', '#e8536f'], WIND = 0.28;
duel({
  W, H, split: 'lr', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Trái/phải giữ thăng bằng · chạm để vụt gối (kéo lên: đòn cao, xuống: đòn thấp) · giữ lên để nhảy, xuống để cúi · P1 W A S D + Space · P2 mũi tên + Enter', 'Left/right to balance · tap to swing (up: high, down: low) · hold up to hop, down to duck · P1 W A S D + Space · P2 arrows + Enter') : T('Giữ thăng bằng, vụt gối khi máy đang chao đảo!', 'Keep your balance, swing while the CPU wobbles!')),
  init: () => ({ f: [] }),
  round(g) { g.splash = null; g.f = [0, 1].map((i) => ({ b: (Math.random() - 0.5) * 0.1, bv: 0, st: 'idle', t: 0, h: 0, pose: 0, hit: 0, fall: 0 })); g.t = 0; },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.t += dt;
    g.f.forEach((f, i) => { const c = ctl[i], away = i ? 1 : -1; f.t -= dt; f.hit -= dt;
      // thăng bằng: hệ không ổn định + lực người chơi
      const noise = (Math.sin(g.t * 1.7 + i * 2) + Math.sin(g.t * 3.1 + i)) * WIND * (0.4 + g.t * 0.02);
      f.bv += (f.b * 2.6 + noise + c.x * 2.4) * dt; f.bv *= Math.exp(-1.6 * dt); f.b += f.bv * dt;
      if (f.st === 'idle') { f.pose = c.y > 0.5 ? 1 : c.y < -0.5 ? -1 : 0; if (c.a) { f.st = 'wind'; f.t = 0.24; f.h = c.y < -0.3 ? 'hi' : c.y > 0.3 ? 'lo' : 'mid'; f.pose = 0; } }
      else if (f.st === 'wind' && f.t <= 0) { f.st = 'swing'; f.t = 0.14; api.sound.tone(260, 0.05, 'triangle', 0.05);
        const o = g.f[1 - i]; let blocked = false, miss = false;
        if (o.st === 'swing' || (o.st === 'wind' && o.t < 0.06)) blocked = o.h === f.h; if (f.h === 'hi' && o.pose === 1) miss = true; if (f.h === 'lo' && o.pose === -1) miss = true;
        if (blocked) { o.bv += -away * 0.4; f.bv += away * 0.4; api.sound.tone(700, 0.05, 'square', 0.05); api.P.burst((X[0] + X[1]) / 2, LOGY - 60, '#fff', 8, 100, 0); }
        else if (miss) { f.bv += (i ? -1 : 1) * 0.5; if (api.cpu() && i === 1) Hub.unlock('dodge'); }
        else { const pw = f.h === 'mid' ? 1.05 : 1.3; o.bv += (i ? -1 : 1) * pw * (1 + Math.abs(o.b)); o.hit = 0.3; api.P.burst(X[1 - i], LOGY - 70, '#fff', 14, 160, 40); api.sound.tone(180, 0.08, 'sine', 0.1); Hub.vibrate && Hub.vibrate(20); } }
      else if (f.st === 'swing' && f.t <= 0) { f.st = 'rec'; f.t = 0.3; } else if (f.st === 'rec' && f.t <= 0) f.st = 'idle'; });
    for (let i = 0; i < 2; i++) if (Math.abs(g.f[i].b) >= 1) { if (api.cpu() && i === 1 && g.t < 6) Hub.unlock('quick'); api.P.burst(X[i] + g.f[i].b * 40, LOGY + 70, '#8fd0f0', 30, 200, 160); g.f[i].fall = 0.001; g.f[i].fs = Math.sign(g.f[i].b) || 1; g.f[i].spl = 0; api.sound.tone(120, 0.2, 'sine', 0.12); return api.point(1 - i, T('Rơi xuống suối!', 'Splash!')); }
  },
  idle(dt, g) { if (!g.f) return; g.f.forEach((f, i) => { if (!f || !f.fall) return; f.fall += dt; if (!f.spl && f.fall > 0.38) { f.spl = 1; g.splash = { x: X[i] + f.fs * 52, t: 0 }; Hub.sound.play('boom'); } }); if (g.splash) g.splash.t += dt; },
  ai(g) { const me = g.f[1], op = g.f[0]; if (!me) return null; const lv = g.lv || 1;
    const corr = -(me.b * (1.5 + lv * 0.25) + me.bv * (0.5 + lv * 0.08)); let x = Math.max(-1, Math.min(1, corr / 1.2)); if (Math.random() < (10 - lv) * 0.02) x *= 0.3; // sửa thăng bằng
    let y = 0, a = false;
    if (op.st === 'wind' && Math.random() < 0.1 + lv * 0.07) y = op.h === 'hi' ? 1 : op.h === 'lo' ? -1 : 0;
    else if (me.st === 'idle' && Math.abs(me.b) < 0.55 && (Math.abs(op.b) > 0.35 || Math.random() < 0.02 + lv * 0.006)) { a = true; y = op.pose === 1 ? 0.6 : op.pose === -1 ? -0.6 : [-0.6, 0, 0.6][Math.floor(Math.random() * 3)]; }
    return { x, y, a }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#a9d8ff'); sky.addColorStop(0.55, '#dff0ff'); sky.addColorStop(1, '#f6efe2'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,244,200,.85)'; ctx.beginPath(); ctx.arc(W - 210, 86, 22, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,244,200,.25)'; ctx.beginPath(); ctx.arc(W - 210, 86, 34, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; for (let k = 0; k < 4; k++) { const cx = ((k * 190 + t * (8 + k * 3)) % (W + 160)) - 80, cy = 70 + (k % 2) * 34 + k * 6; ctx.beginPath(); ctx.ellipse(cx, cy, 34, 11, 0, 0, 7); ctx.ellipse(cx - 16, cy - 6, 16, 11, 0, 0, 7); ctx.ellipse(cx + 12, cy - 9, 19, 13, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#b9dcb0'; ctx.beginPath(); ctx.moveTo(0, 200); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 150 - Math.sin(x * 0.011) * 30 - Math.sin(x * 0.03) * 8); ctx.lineTo(W, 200); ctx.fill(); // núi xa
    ctx.fillStyle = '#9fd49a'; ctx.beginPath(); ctx.moveTo(0, 190); ctx.lineTo(150, 200); ctx.lineTo(170, H); ctx.lineTo(0, H); ctx.fill(); ctx.beginPath(); ctx.moveTo(W, 190); ctx.lineTo(W - 150, 200); ctx.lineTo(W - 170, H); ctx.lineTo(W, H); ctx.fill();
    const wg = ctx.createLinearGradient(0, 260, 0, H); wg.addColorStop(0, '#8fd0ee'); wg.addColorStop(1, '#4f9fcf'); ctx.fillStyle = wg; ctx.fillRect(150, 262, W - 300, H - 262); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(W / 2, 266, (W - 300) / 2, 5, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; for (let k = 0; k < 8; k++) { const x = 160 + ((k * 61 + t * 40) % (W - 330)); ctx.beginPath(); ctx.moveTo(x, 290 + (k % 3) * 20); ctx.lineTo(x + 20, 290 + (k % 3) * 20); ctx.stroke(); }
    ctx.fillStyle = '#5a3a24'; for (const x of [160, W - 166]) ctx.fillRect(x, LOGY + 10, 6, 270 - LOGY); ctx.fillStyle = '#8a5a3a'; ctx.beginPath(); ctx.roundRect(140, LOGY, W - 280, 18, 9); ctx.fill(); ctx.fillStyle = '#b98a5a'; ctx.fillRect(146, LOGY + 3, W - 292, 4); ctx.strokeStyle = 'rgba(80,50,30,.4)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 170; x < W - 170; x += 50) { ctx.moveTo(x, LOGY + 9); ctx.lineTo(x + 26, LOGY + 11); } ctx.stroke(); ctx.fillStyle = '#d8aa78'; ctx.beginPath(); ctx.ellipse(140, LOGY + 9, 5, 9, 0, 0, 7); ctx.ellipse(W - 140, LOGY + 9, 5, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 14; k++) { const sx = 160 + ((k * 73 + t * 14) % (W - 320)), sy = 280 + ((k * 37) % (H - 290)), a = 0.5 + 0.5 * Math.sin(t * 3 + k); ctx.globalAlpha = a; ctx.fillRect(sx, sy, 10 + (k % 3) * 6, 2); } ctx.globalAlpha = 1;
    if (g.splash && g.splash.t < 1) { const k = g.splash.t; ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.lineWidth = 3; for (const r of [1, 0.6]) { ctx.beginPath(); ctx.ellipse(g.splash.x, 300, 20 + k * 70 * r, 5 + k * 14 * r, 0, 0, 7); ctx.stroke(); } ctx.fillStyle = 'rgba(200,235,255,' + (1 - k) + ')'; for (let q = -3; q <= 3; q++) { const h = Math.sin(Math.min(1, k * 2) * Math.PI) * (40 - Math.abs(q) * 8); ctx.beginPath(); ctx.ellipse(g.splash.x + q * 9, 300 - h, 4, 7, 0, 0, 7); ctx.fill(); } }
    g.f.forEach((f, i) => { if (!f) return; const dir = i ? -1 : 1, x = X[i], ang = f.b * 0.9; ctx.save(); ctx.translate(x, LOGY); if (f.fall) { const ft = Math.min(f.fall, 0.6); ctx.translate(f.fs * ft * 90, ft * ft * 260); ctx.rotate(f.fs * ft * 2.2); if (f.fall > 0.5) { ctx.globalAlpha = Math.max(0, 1 - (f.fall - 0.5) * 3); } } ctx.rotate(ang);
      const duck = f.pose === 1 ? 14 : 0, hop = f.pose === -1 ? 10 : 0; ctx.translate(0, -hop);
      ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-6, -24 + duck * 0.5); ctx.lineTo(-9, 0); ctx.moveTo(6, -24 + duck * 0.5); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.roundRect(-13, -54 + duck, 26, 32 - duck * 0.3, 9); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -66 + duck, 13, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(dir * 5, -68 + duck, 2, 0, 7); ctx.fill(); if (f.hit > 0) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.09; icon(ctx, 'star', Math.cos(a) * 15, -86 + duck + Math.sin(a) * 4, 4.5); }
      // gối
      const hy = f.h === 'hi' ? -80 : f.h === 'lo' ? -20 : -48; let px = dir * 14, py = -60 + duck, pa = -0.8 * dir;
      if (f.st === 'wind') { px = -dir * 22; py = hy - 18; pa = 0.9 * dir; } else if (f.st === 'swing') { px = dir * 44; py = hy; pa = 0; } else if (f.st === 'rec') { px = dir * 30; py = hy + 10; pa = -0.4 * dir; }
      ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(dir * 6, -46 + duck); ctx.lineTo(px, py); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.save(); ctx.translate(px + dir * 10, py); ctx.rotate(pa); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(53,45,92,.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-10, -16, 20, 32, 8); ctx.fill(); ctx.stroke(); ctx.fillStyle = COL[i]; ctx.globalAlpha = 0.3; ctx.fillRect(-10, -3, 20, 6); ctx.globalAlpha = 1; ctx.restore();
      ctx.restore();
      // thước thăng bằng
      const bx = x - 40, by = 40; ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.roundRect(bx, by, 80, 10, 5); ctx.fill(); ctx.fillStyle = Math.abs(f.b) > 0.7 ? '#e8536f' : Math.abs(f.b) > 0.4 ? '#f2c14e' : '#3fb47a'; ctx.beginPath(); ctx.arc(bx + 40 + f.b * 38, by + 5, 7, 0, 7); ctx.fill(); });
  }
});
