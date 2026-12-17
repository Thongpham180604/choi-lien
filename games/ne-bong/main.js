// Bóng Né – một quả bóng, hai người, mỗi người một nửa sân. Nhặt bóng rồi ném trúng đối thủ để ghi điểm. Bị ném thì né – hoặc chạm đúng lúc bóng tới để bắt gọn!
import { duel, Hub, T } from './duel.js';
import { bong } from './kit.js';
const W = 360, H = 600, R = 16, MID = H / 2, TOP = 40, BOT = H - 12, BR = 9;
duel({
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo để chạy · có bóng: chạm để ném · bóng bay tới: chạm đúng lúc để bắt · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to run · holding the ball: tap to throw · ball incoming: tap just in time to catch · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để chạy · chạm để ném · chạm đúng lúc để bắt bóng', 'Drag to run · tap to throw · tap just in time to catch')),
  init: () => ({ p: [], ball: null }),
  round(g) { g.p = [{ x: W / 2, y: BOT - 60, catchT: 0, cd: 0, hold: 0 }, { x: W / 2, y: TOP + 60, catchT: 0, cd: 0, hold: 0 }]; g.n = (g.n || 0) + 1; g.ball = { x: W / 2, y: g.n % 2 ? MID + 60 : MID - 60, vx: 0, vy: 0, live: false, own: -1, o: -1, bounces: 0 }; },
  update(dt, g, ctl, api) { g.lv = api.lv; const B = g.ball;
    g.p.forEach((p, i) => { const c = ctl[i], sp = B.own === i ? 150 : 200; p.x = Math.max(R, Math.min(W - R, p.x + c.x * sp * dt)); p.y = Math.max(i ? TOP + R : MID + R + 4, Math.min(i ? MID - R - 4 : BOT - R, p.y + c.y * sp * dt)); p.catchT -= dt; p.cd -= dt;
      if (B.own === i) { p.hold += dt; if (c.a || p.hold > 4) { const op = g.p[1 - i], d = Math.hypot(op.x - p.x, op.y - p.y) || 1, s = 430; B.own = -1; B.live = true; B.o = i; B.bounces = 0; B.x = p.x; B.y = p.y + (i ? R + BR : -R - BR); B.vx = ((op.x - p.x) / d) * s + (Math.random() - 0.5) * 40; B.vy = ((op.y - p.y) / d) * s; api.sound.tone(i ? 480 : 560, 0.06, 'triangle', 0.08); } }
      else if (c.a && p.cd <= 0) { p.catchT = 0.18; p.cd = 1.1; } });
    if (B.own >= 0) { const p = g.p[B.own]; B.x = p.x + 12; B.y = p.y + (B.own ? 10 : -10); return; }
    B.x += B.vx * dt; B.y += B.vy * dt; if (B.x < BR || B.x > W - BR) { B.vx = -B.vx; B.x = Math.max(BR, Math.min(W - BR, B.x)); B.bounces++; }
    if (B.y < TOP + BR || B.y > BOT - BR) { B.vy = -B.vy * 0.6; B.y = Math.max(TOP + BR, Math.min(BOT - BR, B.y)); B.live = false; B.bounces++; }
    const k = B.live ? 1 : Math.exp(-2.2 * dt); B.vx *= k; B.vy *= k; if (Math.hypot(B.vx, B.vy) < 120) B.live = false;
    for (let i = 0; i < 2; i++) { const p = g.p[i]; if (Math.hypot(B.x - p.x, B.y - p.y) > R + BR + 2) continue;
      if (B.live && B.o !== i) { if (p.catchT > 0) { B.own = i; B.live = false; p.hold = 0; api.sound.tone(990, 0.1, 'sine', 0.1); api.P.burst(p.x, p.y, '#f2c14e', 18, 150, 0); if (api.cpu() && i === 0) { Hub.unlock('catch'); g.catches = (g.catches || 0) + 1; } return; }
        api.P.burst(p.x, p.y, i ? '#e8536f' : '#7b68c8', 26, 200, 80); Hub.vibrate && Hub.vibrate(40); if (api.cpu() && B.o === 0 && B.bounces > 0) Hub.unlock('trick'); return api.point(B.o, B.bounces ? T('Bóng dội tường!', 'Off the wall!') : T('Trúng!', 'Hit!')); }
      if (!B.live && B.own < 0 && (B.y > MID) === (i === 0)) { B.own = i; p.hold = 0; api.sound.tone(660, 0.05, 'sine', 0.07); } }
    if (!B.live && Math.abs(B.vx) + Math.abs(B.vy) < 20 && Math.abs(B.y - MID) < 6) { B.y += 12; }
    if (!B.live && B.own < 0) { B.rest = (B.rest || 0) + dt; if (B.rest > 5) { B.rest = 0; B.vy = B.y > MID ? -300 : 300; B.vx = (Math.random() - 0.5) * 120; api.sound.tone(330, 0.08, 'sine', 0.06); } } else B.rest = 0; },
  ai(g) { const me = g.p[1], op = g.p[0], B = g.ball; if (!me) return null; const lv = g.lv || 1; let tx = W / 2, ty = TOP + 70, a = false;
    if (B.own === 1) { tx = op.x < W / 2 ? W - 60 : 60; ty = MID - 60; a = me.hold > 0.6 + Math.random() * (1.2 - lv * 0.08); }
    else if (B.live && B.o === 0) { const tt = (me.y - B.y) / (B.vy || -1), px = B.x + B.vx * Math.max(0, tt); if (tt > 0 && tt < 0.6) { if (Math.random() < 0.12 + lv * 0.05 && tt < 0.2) a = true; else tx = me.x + (px < me.x ? 80 : -80); ty = me.y; } }
    else if (B.y < MID) { tx = B.x; ty = B.y; } else { tx = W - op.x; ty = TOP + 80; }
    const dx = tx - me.x, dy = ty - me.y; return { x: Math.max(-1, Math.min(1, dx / 25)), y: Math.max(-1, Math.min(1, dy / 25)), a }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#e6f2ea'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#f3ede0'; ctx.fillRect(0, TOP, W, BOT - TOP);
    ctx.strokeStyle = '#d8b98a'; ctx.lineWidth = 4; ctx.strokeRect(2, TOP, W - 4, BOT - TOP); ctx.beginPath(); ctx.moveTo(0, MID); ctx.lineTo(W, MID); ctx.stroke(); ctx.beginPath(); ctx.arc(W / 2, MID, 40, 0, 7); ctx.stroke();
    const B = g.ball; if (!B) return;
    g.p.forEach((p, i) => { if (p.catchT > 0) { ctx.strokeStyle = 'rgba(242,193,78,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, R + 8, 0, 7); ctx.stroke(); } bong(ctx, p.x, p.y, R, { c: '#fff', look: [(B.x - p.x) / 200, (B.y - p.y) / 200] }); ctx.fillStyle = i ? '#e8536f' : '#7b68c8'; ctx.beginPath(); ctx.ellipse(p.x, p.y + R * 0.75, R * 0.7, 4, 0, 0, 7); ctx.fill(); });
    if (B.live) { ctx.strokeStyle = 'rgba(232,83,111,.25)'; ctx.lineWidth = BR * 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(B.x, B.y); ctx.lineTo(B.x - B.vx * 0.05, B.y - B.vy * 0.05); ctx.stroke(); }
    ctx.fillStyle = '#e8753c'; ctx.beginPath(); ctx.arc(B.x, B.y, BR, 0, 7); ctx.fill(); ctx.strokeStyle = '#b8521f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(B.x - BR, B.y); ctx.lineTo(B.x + BR, B.y); ctx.stroke();
  }
});
