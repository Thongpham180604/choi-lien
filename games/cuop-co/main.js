// Cướp Cờ – lẻn sang sân đối thủ, giật lá cờ rồi chạy về nhà. Ở sân nhà bạn có thể chạm bắt đối thủ để đưa họ về vạch xuất phát. Chạm nhanh để bứt tốc (có thời gian hồi).
import { duel, Hub, T } from './duel.js';
import { bong } from './kit.js';
const W = 360, H = 600, R = 15, MID = H / 2, TOP = 36, BOT = H - 10;
const BUSH = [[70, 210], [290, 210], [180, 250], [70, 390], [290, 390], [180, 350]];
const home = (i) => ({ x: W / 2, y: i ? TOP + 30 : BOT - 30 });
duel({
  W, H, split: 'tb', rounds: 3,
  hint: (m) => (m === 'duo' ? T('Kéo để chạy, chạm nhanh để bứt tốc · mang cờ đối thủ về sân nhà · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to run, tap to sprint · bring the enemy flag home · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để chạy, chạm nhanh để bứt tốc · mang cờ đối thủ về sân nhà', 'Drag to run, tap to sprint · bring the enemy flag home')),
  init: () => ({ p: [], flags: [] }),
  round(g) { g.p = [0, 1].map((i) => ({ ...home(i), has: false, dash: 0, cd: 0, jail: 0 })); g.flags = [{ x: W / 2, y: BOT - 30, at: true }, { x: W / 2, y: TOP + 30, at: true }]; g.caps = [0, 0]; g.tagged = false; },
  update(dt, g, ctl, api) { g.lv = api.lv;
    g.p.forEach((p, i) => { const c = ctl[i]; p.cd -= dt; p.dash -= dt; p.jail -= dt; if (p.jail > 0) return; if (c.a && p.cd <= 0) { p.dash = 0.35; p.cd = 2.2; api.sound.tone(500, 0.05, 'sine', 0.06); }
      const sp = (p.dash > 0 ? 330 : 165) * (p.has ? 0.85 : 1); let nx = Math.max(R, Math.min(W - R, p.x + c.x * sp * dt)), ny = Math.max(TOP + R, Math.min(BOT - R, p.y + c.y * sp * dt));
      { const f = g.flags[i], dx = nx - f.x, dy = ny - f.y, d = Math.hypot(dx, dy); if (f.at && d < 48 && d > 0) { nx = f.x + dx / d * 48; ny = f.y + dy / d * 48; } }
      for (const [bx, by] of BUSH) { const dx = nx - bx, dy = ny - by, d = Math.hypot(dx, dy); if (d < R + 20 && d > 0) { nx = bx + dx / d * (R + 20); ny = by + dy / d * (R + 20); } } p.x = nx; p.y = ny;
      const ef = g.flags[1 - i]; if (!p.has && ef.at && Math.hypot(p.x - ef.x, p.y - ef.y) < R + 12) { p.has = true; ef.at = false; api.sound.tone(880, 0.1, 'triangle', 0.08); }
      const mine = i ? p.y < MID : p.y > MID; if (p.has && mine) { p.has = false; api.P.burst(p.x, p.y, '#f2c14e', 30, 180, 0); if (api.cpu() && i === 0 && g.p[1].jail <= 0 && !g.tagged) Hub.unlock('sneak'); return api.point(i, T('Cướp cờ thành công!', 'Flag captured!')); } });
    if (g.p.length < 2) return; const [a, b] = g.p; if (a.jail <= 0 && b.jail <= 0 && Math.hypot(a.x - b.x, a.y - b.y) < 2 * R) {
      const aHome = a.y > MID, bHome = b.y < MID; // ai đang ở sân nhà thì bắt được người kia
      const victim = aHome && !bHome ? b : bHome && !aHome ? a : null;
      if (victim) { const vi = g.p.indexOf(victim); api.P.burst(victim.x, victim.y, vi ? '#e8536f' : '#7b68c8', 20, 160, 0); api.sound.tone(200, 0.12, 'square', 0.07); if (victim.has) { victim.has = false; g.flags[1 - vi].at = true; } Object.assign(victim, home(vi)); victim.jail = 1.2; if (vi === 0) g.tagged = true; if (api.cpu() && vi === 1) Hub.unlock('tag'); } } },
  ai(g) { const me = g.p[1], op = g.p[0]; if (!me) return null; const lv = g.lv || 1; let tx, ty, a = false;
    if (me.has) { tx = me.x + (me.x < op.x ? -60 : 60); ty = TOP + 20; if (Math.hypot(op.x - me.x, op.y - me.y) < 90) a = true; }
    else if (op.has || (op.y < MID - 20 && Math.hypot(op.x - me.x, op.y - me.y) < 70 + 12 * lv)) { tx = op.x; ty = Math.min(op.y, MID - R - 2); a = Math.hypot(op.x - me.x, op.y - me.y) < 70; }
    else { tx = g.flags[0].x; ty = g.flags[0].y; if (me.y > MID && Math.hypot(op.x - me.x, op.y - me.y) < 90 && op.y > MID) { tx = me.x + (me.x < op.x ? -90 : 90); ty = Math.max(op.y, g.flags[0].y - 40); a = me.cd <= 0 && Math.random() < 0.03 * lv; } a = me.y > MID + 100 && Math.random() < 0.02 * lv; }
    let dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    for (const [bx, by] of BUSH) { const ox = bx - me.x, oy = by - me.y, along = ox * dx + oy * dy, side = ox * dy - oy * dx; if (along > 0 && along < 70 && Math.abs(side) < R + 26) { const k = side >= 0 ? 1.4 : -1.4, px = dy, py = -dx; dx -= px * k; dy -= py * k; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; } }
    const sp = Math.min(1, 0.66 + 0.04 * lv); return { x: dx * sp, y: dy * sp, a }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#ece4f9'; ctx.fillRect(0, MID, W, H - MID); ctx.fillStyle = '#fde5ec'; ctx.fillRect(0, 0, W, MID);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(0, MID); ctx.lineTo(W, MID); ctx.stroke(); ctx.setLineDash([]);
      for (const [bx, by] of BUSH) { ctx.fillStyle = '#7fc99a'; ctx.beginPath(); ctx.arc(bx - 8, by + 4, 14, 0, 7); ctx.arc(bx + 8, by + 4, 14, 0, 7); ctx.arc(bx, by - 6, 15, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(bx - 4, by - 10, 5, 0, 7); ctx.fill(); }
    const flag = (x, y, col) => { ctx.strokeStyle = '#6b5a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x, y - 18); ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x + 18 + Math.sin(t * 6) * 2, y - 12); ctx.lineTo(x, y - 5); ctx.fill(); };
    g.flags.forEach((f, i) => { ctx.strokeStyle = i ? 'rgba(232,83,111,.35)' : 'rgba(123,104,200,.35)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(f.x, f.y, 48 - R, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(f.x, f.y, 18, 0, 7); ctx.fill(); if (f.at) flag(f.x, f.y, i ? '#e8536f' : '#7b68c8'); });
    g.p.forEach((p, i) => { ctx.globalAlpha = p.jail > 0 ? 0.4 : 1; bong(ctx, p.x, p.y, R, { c: '#fff', sq: p.dash > 0 ? 0.1 : 0 }); ctx.fillStyle = i ? '#e8536f' : '#7b68c8'; ctx.beginPath(); ctx.arc(p.x, p.y - R * 0.95, 5, 0, 7); ctx.fill(); ctx.globalAlpha = 1; if (p.has) flag(p.x + 10, p.y - 8, i ? '#7b68c8' : '#e8536f'); });
  }
});
