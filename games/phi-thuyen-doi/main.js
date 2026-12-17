// Phi Thuyền Đối Đầu – hai phi thuyền đấu súng giữa bãi thiên thạch. Mỗi hiệp 3 máu; nhặt khiên ⛨ và đạn ba ✦ rơi giữa trận.
import { duel, Hub, T } from './duel.js';
const W = 360, H = 600, SR = 14;
const wrap = (o) => { if (o.x < 0) o.x += W; if (o.x > W) o.x -= W; if (o.y < 0) o.y += H; if (o.y > H) o.y -= H; };
duel({
  W, H, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Kéo để bay (thuyền tự quay theo), chạm nhanh để bắn · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to fly (ship turns to match), tap to fire · P1 WASD + Space · P2 arrows + Enter') : T('Kéo hoặc phím để bay, chạm/Space để bắn', 'Drag or keys to fly, tap/Space to fire')),
  init: () => ({ s: [], shots: [], rocks: [], items: [], t: 0, stars: Array.from({ length: 60 }, () => [Math.random() * W, Math.random() * H, Math.random()]) }),
  round(g) { g.s = [{ x: W / 2, y: H - 90, a: -Math.PI / 2, vx: 0, vy: 0, hp: 3, cd: 0, inv: 1, sh: 0, tri: 0 }, { x: W / 2, y: 90, a: Math.PI / 2, vx: 0, vy: 0, hp: 3, cd: 0, inv: 1, sh: 0, tri: 0 }]; g.shots = []; g.items = []; g.t = 0;
    g.rocks = Array.from({ length: 4 }, (_, k) => ({ x: 60 + k * 80, y: H / 2 + (k % 2 ? 50 : -50), vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, r: 18 + Math.random() * 10 })); },
  update(dt, g, ctl, api) {
    g.t += dt;
    if (Math.random() < dt * 0.12 && g.items.length < 2) g.items.push({ x: 40 + Math.random() * (W - 80), y: H / 2 + (Math.random() - 0.5) * 200, k: Math.random() < 0.5 ? 'sh' : 'tri', t: 8 });
    g.s.forEach((s, i) => { const c = ctl[i], m = Math.hypot(c.x, c.y); s.cd -= dt; s.inv -= dt; s.sh -= dt; s.tri -= dt;
      if (m > 0.2) { const ta = Math.atan2(c.y, c.x); let d = ta - s.a; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; s.a += Math.max(-7 * dt, Math.min(7 * dt, d)); s.vx += Math.cos(s.a) * 340 * m * dt; s.vy += Math.sin(s.a) * 340 * m * dt; }
      const k = Math.exp(-1.2 * dt); s.vx *= k; s.vy *= k; s.x += s.vx * dt; s.y += s.vy * dt; wrap(s);
      if ((c.a || (c.hold && !c.pos && i === 1 && !api.cpu())) && s.cd <= 0) { s.cd = 0.32; const spread = s.tri > 0 ? [-0.22, 0, 0.22] : [0]; for (const o of spread) g.shots.push({ x: s.x + Math.cos(s.a) * 16, y: s.y + Math.sin(s.a) * 16, vx: Math.cos(s.a + o) * 420 + s.vx * 0.5, vy: Math.sin(s.a + o) * 420 + s.vy * 0.5, o: i, t: 1.4 }); api.sound.tone(i ? 700 : 820, 0.04, 'square', 0.05); }
      for (const it of g.items) if (!it.got && Math.hypot(it.x - s.x, it.y - s.y) < 22) { it.got = 1; if (it.k === 'sh') s.sh = 5; else s.tri = 6; api.sound.tone(990, 0.1, 'sine', 0.1); } });
    g.items = g.items.filter((it) => !it.got && (it.t -= dt) > 0);
    for (const r of g.rocks) { r.x += r.vx * dt; r.y += r.vy * dt; wrap(r); for (const s of g.s) { const dx = s.x - r.x, dy = s.y - r.y, d = Math.hypot(dx, dy); if (d < r.r + SR && d > 0) { s.x = r.x + dx / d * (r.r + SR); s.y = r.y + dy / d * (r.r + SR); s.vx = dx / d * 150; s.vy = dy / d * 150; } } }
    for (const b of g.shots) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; wrap(b); if (g.rocks.some((r) => Math.hypot(b.x - r.x, b.y - r.y) < r.r)) b.t = 0;
      const tg = g.s[1 - b.o]; if (b.t > 0 && Math.hypot(b.x - tg.x, b.y - tg.y) < SR + 2) { b.t = 0; if (tg.sh > 0 || tg.inv > 0) { api.P.burst(b.x, b.y, '#5ad8d0', 6, 80, 0); continue; } tg.hp--; tg.inv = 0.6; api.P.burst(tg.x, tg.y, '#f29c3c', 16, 150, 0); Hub.vibrate && Hub.vibrate(30); api.sound.tone(160, 0.14, 'sawtooth', 0.1);
        if (tg.hp <= 0) { api.P.burst(tg.x, tg.y, b.o ? '#7b68c8' : '#e8536f', 30, 220, 0); if (b.o === 0 && g.s[0].hp === 3 && api.cpu()) Hub.unlock('flawless'); return api.point(b.o, T('Hạ gục!', 'Shot down!')); } } }
    g.shots = g.shots.filter((b) => b.t > 0);
  },
  ai(g, dt) { const me = g.s[1], op = g.s[0]; let dx = op.x - me.x, dy = op.y - me.y; const d = Math.hypot(dx, dy) || 1; const lead = d / 420; const tx = op.x + op.vx * lead - me.x, ty = op.y + op.vy * lead - me.y; const ta = Math.atan2(ty, tx);
    let mx = tx / d, my = ty / d; if (d < 140) { mx = -mx * 0.6 + my * 0.5; my = -my * 0.6 - mx * 0.5; }
    const it = g.items[0]; if (it && Math.hypot(it.x - me.x, it.y - me.y) < 160) { const ix = it.x - me.x, iy = it.y - me.y, id = Math.hypot(ix, iy) || 1; mx = ix / id; my = iy / id; }
    let da = ta - me.a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283; return { x: mx * 0.8, y: my * 0.8, a: Math.abs(da) < 0.25 && Math.random() < 0.3 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#1d1838'; ctx.fillRect(0, 0, W, H); for (const [x, y, z] of g.stars) { ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + z * 0.6) + ')'; ctx.fillRect(x, y, 1.5, 1.5); }
    for (const r of g.rocks) { ctx.fillStyle = '#5a507c'; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.fill(); ctx.fillStyle = '#4a4268'; ctx.beginPath(); ctx.arc(r.x + r.r * 0.3, r.y - r.r * 0.2, r.r * 0.3, 0, 7); ctx.fill(); }
    for (const it of g.items) { ctx.fillStyle = it.k === 'sh' ? '#5ad8d0' : '#f2c14e'; ctx.globalAlpha = it.t < 2 && t % 0.3 < 0.15 ? 0.4 : 1; ctx.beginPath(); ctx.arc(it.x, it.y, 11, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = '#1d1838'; ctx.font = '900 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(it.k === 'sh' ? '⛨' : '✦', it.x, it.y + 5); }
    for (const b of g.shots) { ctx.fillStyle = b.o ? '#ff9db3' : '#c9b8ff'; ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 7); ctx.fill(); }
    g.s.forEach((s, i) => { if (s.inv > 0 && t % 0.16 < 0.08) return; ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.fillStyle = i ? '#e8536f' : '#7b68c8'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(SR + 2, 0); ctx.lineTo(-SR, -SR * 0.75); ctx.lineTo(-SR * 0.5, 0); ctx.lineTo(-SR, SR * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      if (s.sh > 0) { ctx.strokeStyle = 'rgba(90,216,208,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, SR + 8, 0, 7); ctx.stroke(); }
      for (let k = 0; k < 3; k++) { ctx.fillStyle = k < s.hp ? (i ? '#e8536f' : '#7b68c8') : 'rgba(255,255,255,.2)'; ctx.fillRect(s.x - 15 + k * 11, s.y + (i ? -26 : 22), 9, 4); } });
  }
});
