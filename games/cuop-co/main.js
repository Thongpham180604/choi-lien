// Cướp Cờ – lẻn sang sân đối thủ, giật lá cờ rồi chạy về nhà. Ở sân nhà bạn có thể chạm bắt đối thủ để đưa họ về vạch xuất phát. Chạm nhanh để bứt tốc (có thời gian hồi).
import { duel, Hub, T } from './duel.js';
import { bong } from './kit.js';
let W = 360; const H = 600, R = 15, MID = H / 2, TOP = 36, BOT = H - 10;
const BUSH0 = [[70, 210], [290, 210], [180, 250], [70, 390], [290, 390], [180, 350]], BUSH = BUSH0.map((b) => b.slice());
const home = (i) => ({ x: W / 2, y: i ? TOP + 30 + 64 : BOT - 30 - 64 }); // xuất phát trước vòng bảo vệ cờ (không đứng đè lên cờ nhà)
duel({
  wide: 800, resize(w) { W = w; BUSH.forEach((b, i) => { b[0] = BUSH0[i][0] * w / 360; }); }, /* [w20] sân rộng theo màn hình */
  W, H, split: 'tb', rounds: 3,
  hint: (m) => (m === 'duo' ? T('Kéo để chạy, chạm nhanh để bứt tốc · mang cờ đối thủ về sân nhà · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to run, tap to sprint · bring the enemy flag home · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để chạy, chạm nhanh để bứt tốc · mang cờ đối thủ về sân nhà', 'Drag to run, tap to sprint · bring the enemy flag home')),
  init: () => ({ p: [], flags: [] }),
  round(g) { g.p = [0, 1].map((i) => ({ ...home(i), has: false, dash: 0, cd: 0, jail: 0 })); g.flags = [{ x: W / 2, y: BOT - 30, at: true }, { x: W / 2, y: TOP + 30, at: true }]; g.caps = [0, 0]; g.tagged = false; },
  update(dt, g, ctl, api) { g.lv = api.lv;
    g.p.forEach((p, i) => { const c = ctl[i]; p.cd -= dt; p.dash -= dt; p.jail -= dt; if (p.jail > 0) return; if (c.a && p.cd <= 0) { p.dash = 0.35; p.cd = 2.2; api.sound.tone(500, 0.05, 'sine', 0.06); }
      const sp = (p.dash > 0 ? 330 : 165) * (p.has ? 0.85 : 1); let nx = Math.max(R, Math.min(W - R, p.x + c.x * sp * dt)), ny = Math.max(TOP + R, Math.min(BOT - R, p.y + c.y * sp * dt)); p.vx = (nx - p.x) / Math.max(dt, 1e-3); p.vy = (ny - p.y) / Math.max(dt, 1e-3);
      { const f = g.flags[i], dx = nx - f.x, dy = ny - f.y, d = Math.hypot(dx, dy); if (f.at && d < 48 && d > 0) { nx = f.x + dx / d * 48; ny = f.y + dy / d * 48; } }
      for (const [bx, by] of BUSH) { const dx = nx - bx, dy = ny - by, d = Math.hypot(dx, dy); if (d < R + 20 && d > 0) { nx = bx + dx / d * (R + 20); ny = by + dy / d * (R + 20); } } p.x = nx; p.y = ny;
      const ef = g.flags[1 - i]; if (!p.has && ef.at && Math.hypot(p.x - ef.x, p.y - ef.y) < R + 12) { p.has = true; ef.at = false; api.sound.tone(880, 0.1, 'triangle', 0.08); }
      const mine = i ? p.y < MID : p.y > MID; if (p.has && mine) { p.has = false; api.P.burst(p.x, p.y, '#f2c14e', 30, 180, 0); if (api.cpu() && i === 0 && g.p[1].jail <= 0 && !g.tagged) Hub.unlock('sneak'); return api.point(i, T('Cướp cờ thành công!', 'Flag captured!')); } });
    if (g.p.length < 2) return; const [a, b] = g.p; if (a.jail <= 0 && b.jail <= 0 && Math.hypot(a.x - b.x, a.y - b.y) < 2 * R) {
      const aHome = a.y > MID, bHome = b.y < MID; // ai đang ở sân nhà thì bắt được người kia
      const victim = aHome && !bHome ? b : bHome && !aHome ? a : null;
      if (victim) { const vi = g.p.indexOf(victim); api.P.burst(victim.x, victim.y, vi ? '#e8536f' : '#7b68c8', 20, 160, 0); api.sound.tone(200, 0.12, 'square', 0.07); if (victim.has) { victim.has = false; g.flags[1 - vi].at = true; } Object.assign(victim, home(vi)); victim.jail = 1.2; if (vi === 0) g.tagged = true; if (api.cpu() && vi === 1) Hub.unlock('tag'); } } },
  ai(g) { const me = g.p[1], op = g.p[0]; if (!me) return null; const lv = g.lv || 1; let tx, ty, a = false;
    if (me.has) { const sd = me.x < op.x ? -1 : 1; if (op.y > MID && op.y < me.y + 20 && Math.abs(op.x - me.x) < 90) { tx = Math.max(R, Math.min(W - R, op.x + sd * 95)); ty = me.y - 30; } else { tx = me.x + sd * 60; ty = TOP + 20; } if (Math.hypot(op.x - me.x, op.y - me.y) < 90) a = true; }
    else if (op.has || (op.y < MID - 20 && Math.hypot(op.x - me.x, op.y - me.y) < 70 + 12 * lv)) { tx = op.x; ty = Math.min(op.y, MID - R - 2); a = Math.hypot(op.x - me.x, op.y - me.y) < 70; }
    else { tx = g.flags[0].x; ty = g.flags[0].y; const fx = tx - me.x, fy = ty - me.y, fl = Math.hypot(fx, fy) || 1, u = Math.max(0, Math.min(1, ((op.x - me.x) * fx + (op.y - me.y) * fy) / (fl * fl))), gap = Math.hypot(me.x + fx * u - op.x, me.y + fy * u - op.y); // đối thủ có chắn đường tới cờ không?
      const blocked = gap < 2 * R + 18 && Math.hypot(op.x - me.x, op.y - me.y) < 160 && op.y > MID; a = me.y > MID + 100 && Math.random() < 0.02 * lv;
      if (blocked) { const sd = me.x < op.x ? -1 : 1, wx = Math.max(R + 4, Math.min(W - R - 4, op.x + sd * 70)); tx = wx; ty = Math.abs(me.x - wx) > 20 ? Math.min(me.y, op.y - 10) : op.y + 40; } } // vòng sang bên rồi mới bọc vào cờ
    let dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    for (const [bx, by] of BUSH) { const ox = bx - me.x, oy = by - me.y, along = ox * dx + oy * dy, side = ox * dy - oy * dx; if (along > 0 && along < 70 && Math.abs(side) < R + 26) { const k = side >= 0 ? 1.4 : -1.4, px = dy, py = -dx; dx -= px * k; dy -= py * k; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; } }
    const sp = Math.min(1, 0.66 + 0.04 * lv); return { x: dx * sp, y: dy * sp, a }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    // bãi cỏ cắt sọc, hai nửa sân nhuốm màu đội
    for (let y = 0, k = 0; y < H; y += 30, k++) { ctx.fillStyle = k % 2 ? '#9fd8a0' : '#93cf95'; ctx.fillRect(0, y, W, 30); }
    ctx.fillStyle = 'rgba(232,83,111,.12)'; ctx.fillRect(0, 0, W, MID); ctx.fillStyle = 'rgba(123,104,200,.12)'; ctx.fillRect(0, MID, W, H - MID);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 40; k++) { const x = (k * 89) % W, y = (k * 137) % H; ctx.fillRect(x, y, 2, 5); ctx.fillRect(x + 3, y + 1, 2, 4); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(0, MID); ctx.lineTo(W, MID); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = '900 11px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText(T('SÂN NHÀ – BẮT ĐƯỢC ĐỐI THỦ', 'HOME – TAG THE RIVAL'), W / 2, MID + 18); ctx.save(); ctx.translate(W / 2, MID - 18); ctx.rotate(Math.PI); ctx.fillText(T('SÂN NHÀ – BẮT ĐƯỢC ĐỐI THỦ', 'HOME – TAG THE RIVAL'), 0, 4); ctx.restore();
    for (const [bx, by] of BUSH) { ctx.fillStyle = 'rgba(30,80,40,.25)'; ctx.beginPath(); ctx.ellipse(bx + 3, by + 16, 26, 8, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#4fae6e'; ctx.beginPath(); ctx.arc(bx - 9, by + 4, 15, 0, 7); ctx.arc(bx + 9, by + 4, 15, 0, 7); ctx.arc(bx, by - 7, 16, 0, 7); ctx.fill(); ctx.fillStyle = '#6cc489'; ctx.beginPath(); ctx.arc(bx - 7, by, 10, 0, 7); ctx.arc(bx + 4, by - 9, 10, 0, 7); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(bx + 9, by + 6, 2.5, 0, 7); ctx.arc(bx - 10, by + 9, 2.5, 0, 7); ctx.fill(); }
    const flag = (x, y, col) => { ctx.strokeStyle = '#6b5a4a'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x, y - 20); ctx.stroke(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y - 21, 3, 0, 7); ctx.fill(); const w = Math.sin(t * 7 + x) * 3; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.quadraticCurveTo(x + 10, y - 22 + w, x + 20, y - 13 + w * 0.5); ctx.quadraticCurveTo(x + 10, y - 9 - w, x, y - 6); ctx.fill(); };
    g.flags.forEach((f, i) => { const col = i ? '232,83,111' : '123,104,200'; ctx.fillStyle = 'rgba(' + col + ',.15)'; ctx.beginPath(); ctx.arc(f.x, f.y, 48 - R, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(' + col + ',.55)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.arc(f.x, f.y, 48 - R, t * 0.5, t * 0.5 + 6.283); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#efe6d6'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 8, 16, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#d8c7a8'; ctx.beginPath(); ctx.ellipse(f.x, f.y + 10, 16, 5, 0, 0, Math.PI); ctx.fill(); if (f.at) flag(f.x, f.y, '#' + (i ? 'e8536f' : '7b68c8')); });
    g.p.forEach((p, i) => { const col = i ? '#e8536f' : '#7b68c8'; ctx.globalAlpha = p.jail > 0 ? 0.4 : 1; ctx.fillStyle = 'rgba(30,80,40,.25)'; ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + R * 0.95, R, R * 0.35, 0, 0, 7); ctx.fill();
      if (p.dash > 0) { ctx.fillStyle = 'rgba(255,255,255,.45)'; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.arc(p.x - (p.vx || 0) * k * 0.03, p.y - (p.vy || 0) * k * 0.03, R * (1 - k * 0.2), 0, 7); ctx.fill(); } }
      bong(ctx, p.x, p.y, R, { c: '#fff', sq: p.dash > 0 ? 0.1 : 0 }); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y - R * 0.35, R * 0.98, Math.PI * 1.1, Math.PI * 1.9); ctx.fill(); ctx.fillRect(p.x - R * 0.95, p.y - R * 0.5, R * 1.9, 4); ctx.globalAlpha = 1;
      if (p.jail > 0) { ctx.fillStyle = '#fff'; ctx.font = '900 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText(Math.ceil(p.jail) + 's', p.x, p.y - R - 6); }
      if (p.has) flag(p.x + 10, p.y - 8, i ? '#7b68c8' : '#e8536f'); });
  }
});
