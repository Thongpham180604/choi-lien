// Ném Tuyết – mỗi bên một nửa sân tuyết với 3 ụ tuyết che chắn. Chạy né, nấp sau ụ, nặn đủ bóng rồi ném trúng đối thủ.
import { duel, Hub, T } from './duel.js';
import { bong, layer } from './kit.js';
let W = 360; const H = 600, R = 15, MID = H / 2, TOP = 44, BOT = H - 12, AMMO = 3;
const FORTXS = () => { const n = Math.max(3, Math.round(W / 120)); return Array.from({ length: n }, (_, i) => W / 2 + (i - (n - 1) / 2) * 110); }; // [w20] sân rộng: thêm ụ tuyết
const FORTX = (side) => FORTXS().map((x) => ({ x, y: side ? MID - 70 : MID + 70, hp: 4, side }));
function field(c, W, H) {
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#dcecf8'); sky.addColorStop(0.5, '#f4f9fd'); sky.addColorStop(1, '#dcecf8'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    // gò tuyết lượn sóng + vệt bóng xanh nhạt cho có chiều sâu
    c.fillStyle = 'rgba(160,200,230,.18)'; for (let k = 0; k < 7; k++) { const y = TOP + 40 + k * 78; c.beginPath(); c.ellipse((k * 97) % W, y, 120, 16, 0, 0, 7); c.fill(); }
    // cây thông hai bên mép sân
    const pine = (x, y, s) => { c.fillStyle = 'rgba(40,80,90,.18)'; c.beginPath(); c.ellipse(x, y + s * 0.9, s * 0.7, s * 0.18, 0, 0, 7); c.fill(); c.fillStyle = '#7a5a3a'; c.fillRect(x - s * 0.08, y + s * 0.5, s * 0.16, s * 0.4); for (let k = 0; k < 3; k++) { const yy = y - s * 0.5 + k * s * 0.35, ww = s * (0.35 + k * 0.17); c.fillStyle = k % 2 ? '#2f8f6a' : '#3aa37a'; c.beginPath(); c.moveTo(x, yy - s * 0.3); c.lineTo(x + ww, yy + s * 0.25); c.lineTo(x - ww, yy + s * 0.25); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, yy - s * 0.3); c.lineTo(x + ww * 0.45, yy - s * 0.05); c.lineTo(x - ww * 0.45, yy - s * 0.05); c.closePath(); c.fill(); } };
    pine(-4, 140, 34); pine(W + 2, 220, 30); pine(-2, 430, 30); pine(W + 4, 500, 36);
    c.fillStyle = 'rgba(232,83,111,.06)'; c.fillRect(0, TOP, W, MID - TOP); c.fillStyle = 'rgba(123,104,200,.06)'; c.fillRect(0, MID, W, BOT - MID);
    c.strokeStyle = '#a9d4ec'; c.lineWidth = 4; c.setLineDash([12, 10]); c.beginPath(); c.moveTo(0, MID); c.lineTo(W, MID); c.stroke(); c.setLineDash([]);
  c.fillStyle = 'rgba(255,255,255,.9)'; for (let k = 0; k < 60; k++) { c.beginPath(); c.arc((k * 61.7) % W, TOP + (k * 97.3) % (BOT - TOP), 1 + (k % 3) * 0.5, 0, 7); c.fill(); }
}
duel({
  wide: 900, resize(w) { W = w; }, /* [w20] sân rộng theo màn hình */
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo để chạy, chạm nhanh để ném · nấp sau ụ tuyết · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to run, tap to throw · hide behind snow forts · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để chạy, chạm nhanh để ném · bóng tự nặn lại theo thời gian', 'Drag to run, tap to throw · snowballs refill over time')),
  init: () => ({ p: [], balls: [], forts: [], flakes: Array.from({ length: 40 }, () => [Math.random() * W, Math.random() * H, 1 + Math.random() * 2]) }),
  round(g) { g.balls = []; g.forts = FORTX(0).concat(FORTX(1)); g.p = [{ x: W / 2, y: BOT - 40, vx: 0, ammo: AMMO, rl: 0, cd: 0, hit: 0 }, { x: W / 2, y: TOP + 40, vx: 0, ammo: AMMO, rl: 0, cd: 0, hit: 0 }]; },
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
    else { tx = op.x + op.vx * 0.35; ty = MID - 33; } // đứng trước dãy ụ nhà mình để không tự bắn vào ụ
    for (const f of g.forts) if (f.side === 1 && f.hp > 0 && Math.abs(me.x - f.x) < 40 && (f.y - me.y) * (ty - f.y) > 0) { const sx = f.x + (me.x <= f.x ? -50 : 50); tx = sx < R || sx > W - R ? f.x + (me.x <= f.x ? 50 : -50) : sx; ty = me.y; break; } // vòng qua ụ tuyết thay vì húc vào
    const dx = tx - me.x, dy = ty - me.y, blocked = g.forts.some((f) => f.side === 1 && f.hp > 0 && Math.abs(f.x - me.x) < 26 && f.y > me.y);
    return { x: Math.max(-1, Math.min(1, dx / 30)), y: Math.max(-1, Math.min(1, dy / 40)), a: !danger && !blocked && me.ammo > 0 && Math.abs(me.x - (op.x + op.vx * 0.3)) < 30 + (10 - lv) * 4 && Math.random() < 0.2 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    layer(ctx, W, H, field, 'field');
    for (const f of g.forts) if (f.hp > 0) { const r = 12 + f.hp * 3; ctx.fillStyle = 'rgba(70,110,150,.2)'; ctx.beginPath(); ctx.ellipse(f.x + 3, f.y + 8, r + 6, r * 0.55, 0, 0, 7); ctx.fill();
      // ụ tuyết xếp bằng các khối – mất máu thì thấp dần, nứt vỡ
      for (let k = 0; k < f.hp; k++) { const yy = f.y + 6 - k * 7, ww = r + 4 - k * 3; const sg = ctx.createLinearGradient(0, yy - 7, 0, yy + 5); sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#d4e9f6'); ctx.fillStyle = sg; ctx.strokeStyle = '#a9d4ec'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(f.x - ww, yy - 7, ww * 2, 12, 6); ctx.fill(); ctx.stroke(); }
      if (f.hp < 4) { ctx.strokeStyle = 'rgba(90,140,180,.6)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(f.x - 4, f.y - 2); ctx.lineTo(f.x + 2, f.y + 4); ctx.lineTo(f.x - 1, f.y + 9); ctx.stroke(); } }
    for (const b of g.balls) { ctx.fillStyle = 'rgba(70,110,150,.22)'; ctx.beginPath(); ctx.ellipse(b.x + 4, b.y + 8, 6, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(b.x - b.vx * 0.02, b.y - b.vy * 0.03, 4, 0, 7); ctx.fill(); const bg = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, 7); bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#cfe6f5'); ctx.fillStyle = bg; ctx.strokeStyle = '#8fbfdd'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, 6.5, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.9)'; for (const f of g.flakes) { f[1] = (f[1] + f[2] * 0.4) % H; ctx.beginPath(); ctx.arc(f[0] + Math.sin(t + f[1] * 0.02) * 4, f[1], f[2], 0, 7); ctx.fill(); }
    g.p.forEach((p, i) => { const col = i ? '#e8536f' : '#7b68c8'; ctx.fillStyle = 'rgba(70,110,150,.22)'; ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + R * 0.9, R * 0.95, R * 0.35, 0, 0, 7); ctx.fill();
      bong(ctx, p.x, p.y, R, { c: '#fff', look: [0, i ? 0.6 : -0.6] });
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y - R * 0.45, R * 0.82, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y - R * 1.2, 4, 0, 7); ctx.fill(); // mũ len có quả bông
      ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(p.x - R, p.y + R * 0.35, R * 2, 5, 3); ctx.fill(); ctx.fillRect(p.x + R * 0.4, p.y + R * 0.35, 5, 10); // khăn quàng
      for (let k = 0; k < AMMO; k++) { const full = k < p.ammo, cx = p.x - 12 + k * 12, cy = p.y + (i ? -R - 12 : R + 12); ctx.fillStyle = full ? '#fff' : 'rgba(255,255,255,.35)'; ctx.strokeStyle = full ? '#7fb6d8' : 'rgba(127,182,216,.5)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 4.2, 0, 7); ctx.fill(); ctx.stroke();
        if (!full && k === p.ammo) { ctx.strokeStyle = '#4a8fe0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 6, -Math.PI / 2, -Math.PI / 2 + p.rl / 1.1 * 6.283); ctx.stroke(); } } });
  }
});
