// Ném Tuyết – mỗi bên một nửa sân tuyết với 3 ụ tuyết che chắn. Chạy né, nấp sau ụ, nặn đủ bóng rồi ném trúng đối thủ.
import { duel, Hub, T } from './duel.js';
import { bong } from './kit.js';
const W = 360, H = 600, R = 15, MID = H / 2, TOP = 44, BOT = H - 12, AMMO = 3;
const FORTS = (side) => [70, 180, 290].map((x) => ({ x, y: side ? MID - 70 : MID + 70, hp: 4, side }));
duel({
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo để chạy, chạm nhanh để ném · nấp sau ụ tuyết · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to run, tap to throw · hide behind snow forts · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để chạy, chạm nhanh để ném · bóng tự nặn lại theo thời gian', 'Drag to run, tap to throw · snowballs refill over time')),
  init: () => ({ p: [], balls: [], forts: [], flakes: Array.from({ length: 40 }, () => [Math.random() * W, Math.random() * H, 1 + Math.random() * 2]) }),
  round(g) { g.balls = []; g.forts = FORTS(0).concat(FORTS(1)); g.p = [{ x: W / 2, y: BOT - 40, vx: 0, ammo: AMMO, rl: 0, cd: 0, hit: 0 }, { x: W / 2, y: TOP + 40, vx: 0, ammo: AMMO, rl: 0, cd: 0, hit: 0 }]; },
  update(dt, g, ctl, api) { g.lv = api.lv;
    g.p.forEach((p, i) => { const c = ctl[i]; p.vx = c.x * 190; p.x = Math.max(R, Math.min(W - R, p.x + c.x * 190 * dt)); p.y = Math.max(i ? TOP + R : MID + 30, Math.min(i ? MID - 30 : BOT - R, p.y + c.y * 170 * dt));
      for (const f of g.forts) if (f.hp > 0) { const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy), rr = 22 + R; if (d < rr && d > 0) { p.x = f.x + dx / d * rr; p.y = f.y + dy / d * rr; } }
      p.cd -= dt; p.hit -= dt; if (p.ammo < AMMO) { p.rl += dt; if (p.rl > 1.1) { p.rl = 0; p.ammo++; } }
      if (c.a && p.cd <= 0 && p.ammo > 0) { p.ammo--; p.cd = 0.35; const dir = i ? 1 : -1; g.balls.push({ x: p.x, y: p.y + dir * (R + 4), vx: p.vx * 0.35, vy: dir * 330, o: i }); api.sound.tone(i ? 440 : 520, 0.05, 'triangle', 0.07); } });
    for (const b of g.balls) { b.x += b.vx * dt; b.y += b.vy * dt; if (b.x < 4 || b.x > W - 4) b.vx = -b.vx;
      for (const f of g.forts) if (f.hp > 0 && Math.hypot(b.x - f.x, b.y - f.y) < 24) { b.dead = true; f.hp--; api.P.burst(b.x, b.y, '#fff', 10, 90, 0); api.sound.tone(220, 0.05, 'sine', 0.06); break; }
      if (b.dead) continue; if (b.y < TOP - 10 || b.y > BOT + 10) { b.dead = true; continue; }
      const t = g.p[1 - b.o]; if (Math.hypot(b.x - t.x, b.y - t.y) < R + 5) { b.dead = true; api.P.burst(t.x, t.y, '#fff', 30, 200, 60); Hub.vibrate && Hub.vibrate(40); const fortsLeft = g.forts.filter((f) => f.side === b.o && f.hp > 0).length; if (api.cpu() && b.o === 0 && fortsLeft === 3) Hub.unlock('fortress'); return api.point(b.o, T('Trúng tuyết!', 'Snowed!')); } }
    g.balls = g.balls.filter((b) => !b.dead); },
  ai(g) { const me = g.p[1], op = g.p[0]; if (!me) return null; const lv = g.lv || 1; let tx = op.x, ty = TOP + 50;
    const danger = g.balls.find((b) => b.o === 0 && b.y < me.y + 160 && b.y > me.y - 10 && Math.abs(b.x - me.x) < 26);
    if (danger) tx = me.x + (danger.x < me.x ? 70 : -70); else if (me.ammo === 0) { const f = g.forts.filter((q) => q.side === 1 && q.hp > 0).sort((a, b) => Math.abs(a.x - op.x) - Math.abs(b.x - op.x))[0]; if (f) { tx = f.x; ty = f.y - 45; } }
    else { tx = op.x + op.vx * 0.35; ty = MID - 60; }
    const dx = tx - me.x, dy = ty - me.y, blocked = g.forts.some((f) => f.side === 1 && f.hp > 0 && Math.abs(f.x - me.x) < 26 && f.y > me.y);
    return { x: Math.max(-1, Math.min(1, dx / 30)), y: Math.max(-1, Math.min(1, dy / 40)), a: !danger && !blocked && me.ammo > 0 && Math.abs(me.x - (op.x + op.vx * 0.3)) < 30 + (10 - lv) * 4 && Math.random() < 0.2 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#eaf4fb'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#f7fbfe'; ctx.fillRect(0, TOP, W, BOT - TOP);
    ctx.strokeStyle = '#bfe3f5'; ctx.lineWidth = 4; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(0, MID); ctx.lineTo(W, MID); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; for (const f of g.flakes) { f[1] = (f[1] + f[2] * 0.4) % H; ctx.beginPath(); ctx.arc(f[0] + Math.sin(t + f[1] * 0.02) * 4, f[1], f[2], 0, 7); ctx.fill(); }
    for (const f of g.forts) if (f.hp > 0) { const r = 12 + f.hp * 3; ctx.fillStyle = 'rgba(80,120,160,.18)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 6, r + 4, r * 0.6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#bfe3f5'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, f.y, r + 4, r * 0.8, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    for (const b of g.balls) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#9cc9e3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, 7); ctx.fill(); ctx.stroke(); }
    g.p.forEach((p, i) => { bong(ctx, p.x, p.y, R, { c: '#fff', look: [0, i ? 0.6 : -0.6] }); ctx.fillStyle = i ? '#e8536f' : '#7b68c8'; ctx.beginPath(); ctx.roundRect(p.x - R, p.y - R * 0.15, R * 2, 6, 3); ctx.fill(); // khăn quàng
      for (let k = 0; k < AMMO; k++) { ctx.fillStyle = k < p.ammo ? '#fff' : 'rgba(255,255,255,.3)'; ctx.strokeStyle = '#9cc9e3'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x - 12 + k * 12, p.y + (i ? -R - 10 : R + 10), 4, 0, 7); ctx.fill(); ctx.stroke(); } });
  }
});
