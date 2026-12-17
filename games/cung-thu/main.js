// Cung Thủ – kéo về phía sau để giương cung, thả tay để bắn. Tính cả gió và khoảng cách để trúng hồng tâm!
import { arcade, Hub, T, text, panel, rand, clamp } from './arcade.js';
const W = 360, H = 600, GY = 470, AX = 46, AY = GY - 58, G = 260, ARROWS = 10;
function newTarget(g) { g.tx = rand(200, 330); g.ty = rand(220, GY - 70); g.wind = Math.round(rand(-30, 30)) * (g.n < 2 ? 0 : 1); g.tvy = g.mode === 'move' ? rand(40, 75) * (Math.random() < 0.5 ? 1 : -1) : 0; }
arcade({
  W, H, modes: [['still', 'Bia đứng yên', 'Still target'], ['move', 'Bia di động', 'Moving target']],
  sub: (m) => T('Kéo lùi để giương cung, thả để bắn · 10 mũi tên', 'Drag back to draw, release to shoot · 10 arrows'),
  startOnTap: false,
  perks: [['calm', '🍃', 'Đọc gió', 'Wind reader', 'Gió yếu đi 15%', 'Wind 15% weaker', 3, 50], ['aim', '🔭', 'Ống ngắm', 'Scope', 'Vệt ngắm dài hơn', 'Longer aiming guide', 3, 40], ['extra', '🏹', 'Thêm tên', 'Extra arrow', '+1 mũi tên mỗi ván', '+1 arrow per game', 3, 80]],
  coins: (score) => score / 3,
  init(mode, api) { const g = { mode, n: 0, arrows: ARROWS + api.perk('extra'), calm: 1 - api.perk('calm') * 0.15, guide: 9 + api.perk('aim') * 5, score: 0, aim: null, arrow: null, stuck: [], tx: 280, ty: 360, wind: 0, tvy: 0, last: null, bulls: 0, streak: 0, kbA: -0.5, kbP: 0.6 }; newTarget(g); return g; },
  down(x, y, g) { if (g.arrow) return; g.aim = { x0: x, y0: y, x, y }; },
  move(x, y, d, g) { if (d && g.aim) { g.aim.x = x; g.aim.y = y; } },
  up(x, y, g, api) { if (!g.aim) return; const a = g.aim; g.aim = null; const dx = a.x0 - a.x, dy = a.y0 - a.y, p = Math.min(1, Math.hypot(dx, dy) / 150); if (p < 0.12) return; shoot(g, Math.atan2(dy, dx), p); },
  key(c, g) { if (g.arrow) return; if (c === 'ArrowUp' || c === 'KeyW') g.kbA = Math.max(-1.4, g.kbA - 0.03); if (c === 'ArrowDown' || c === 'KeyS') g.kbA = Math.min(0.6, g.kbA + 0.03); if (c === 'ArrowRight' || c === 'KeyD') g.kbP = Math.min(1, g.kbP + 0.03); if (c === 'ArrowLeft' || c === 'KeyA') g.kbP = Math.max(0.15, g.kbP - 0.03); g.kb = true; if (c === 'Space' || c === 'Enter') shoot(g, g.kbA, g.kbP); },
  update(dt, g, api) {
    if (g.mode === 'move') { g.ty += g.tvy * dt; if (g.ty < 200 || g.ty > GY - 60) { g.tvy *= -1; g.ty = clamp(g.ty, 200, GY - 60); } }
    const a = g.arrow; if (!a) return;
    a.vx += g.wind * g.calm * dt * 1.4; a.vy += G * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.t += dt;
    // chạm bia (bia là đĩa đứng nhìn nghiêng: hình elip dẹt)
    if (a.x >= g.tx - 4 && a.px < g.tx - 4) { const yAt = a.py + (a.y - a.py) * ((g.tx - 4 - a.px) / (a.x - a.px)), off = Math.abs(yAt - g.ty);
      if (off <= 44) { const ring = Math.min(9, Math.floor(off / 4.4)), pts = 10 - ring; hit(g, api, pts, yAt); return; } }
    a.px = a.x; a.py = a.y;
    if (a.y >= GY || a.x > W + 30 || a.x < -30 || a.t > 6) { if (a.y >= GY) g.stuck.push({ x: a.x, y: GY, ang: Math.atan2(a.vy, a.vx), ground: true }); miss(g, api); }
  },
  draw(ctx, g, api) {
    const sky = ctx.createLinearGradient(0, 0, 0, GY); sky.addColorStop(0, '#cfe9ff'); sky.addColorStop(1, '#fff3e0'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, GY);
    ctx.fillStyle = '#c9e7b5'; ctx.beginPath(); ctx.ellipse(90, GY, 160, 50, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.ellipse(300, GY, 140, 40, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#9ed8a8'; ctx.fillRect(0, GY, W, H - GY); ctx.fillStyle = '#8bc996'; for (let x = 0; x < W; x += 14) ctx.fillRect(x, GY, 7, 4);
    // gió
    panel(ctx, W / 2 - 70, 70, 140, 34, 17, 'rgba(255,255,255,.85)'); text(ctx, g.wind === 0 ? T('Lặng gió', 'No wind') : '💨 ' + Math.round(Math.abs(g.wind * g.calm)) + ' ' + (g.wind > 0 ? '→' : '←'), W / 2, 93, 14, '#352d5c', 'center', 800);
    // bia
    ctx.fillStyle = '#8a6440'; ctx.fillRect(g.tx + 2, g.ty + 20, 6, GY - g.ty - 20); ctx.fillRect(g.tx + 8, g.ty + 30, 4, GY - g.ty - 30);
    const RC = ['#fff', '#fff', '#352d5c', '#352d5c', '#4a8fe0', '#4a8fe0', '#e8536f', '#e8536f', '#f2c14e', '#f2c14e'];
    for (let k = 0; k < 10; k++) { const r = 44 - k * 4.4; ctx.fillStyle = RC[k]; ctx.beginPath(); ctx.ellipse(g.tx, g.ty, Math.max(2, r * 0.22), r, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.25)'; ctx.lineWidth = 0.6; ctx.stroke(); }
    for (const s of g.stuck) arrow(ctx, s.ground ? s.x : g.tx - 4, s.ground ? s.y : g.ty + s.dy, s.ang, 0.85);
    // cung thủ
    ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.roundRect(AX - 14, AY + 10, 28, 48, 10); ctx.fill(); ctx.fillStyle = '#f3dcc0'; ctx.beginPath(); ctx.arc(AX, AY, 13, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(AX + 5, AY - 2, 2, 0, 7); ctx.fill();
    let ang = g.kbA, pow = g.kbP; if (g.aim) { const dx = g.aim.x0 - g.aim.x, dy = g.aim.y0 - g.aim.y; ang = Math.atan2(dy, dx); pow = Math.min(1, Math.hypot(dx, dy) / 150); }
    const showAim = g.aim || (g.kb && !g.arrow);
    ctx.save(); ctx.translate(AX + 10, AY + 20); ctx.rotate(ang); ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 26, -1.2, 1.2); ctx.stroke();
    const pull = showAim ? pow * 22 : 0; ctx.strokeStyle = '#655e85'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(Math.cos(-1.2) * 26, Math.sin(-1.2) * 26); ctx.lineTo(-pull, 0); ctx.lineTo(Math.cos(1.2) * 26, Math.sin(1.2) * 26); ctx.stroke(); ctx.restore();
    if (showAim && !g.arrow) { arrow(ctx, AX + 10 + Math.cos(ang) * (24 - pull), AY + 20 + Math.sin(ang) * (24 - pull), ang, 1);
      // vệt ngắm ngắn (không tính gió)
      ctx.fillStyle = 'rgba(108,88,191,.5)'; let x = AX + 10, y = AY + 20, vx = Math.cos(ang) * (220 + pow * 420), vy = Math.sin(ang) * (220 + pow * 420); for (let k = 0; k < g.guide; k++) { for (let s = 0; s < 4; s++) { vy += G * 0.02; x += vx * 0.02; y += vy * 0.02; } ctx.beginPath(); ctx.arc(x, y, Math.max(1, 2.5 - k * 0.1), 0, 7); ctx.fill(); }
      text(ctx, Math.round(pow * 100) + '%', AX + 10, AY - 26, 12, '#6c58bf', 'center', 900); }
    if (g.arrow) arrow(ctx, g.arrow.x, g.arrow.y, Math.atan2(g.arrow.vy, g.arrow.vx), 1);
    // HUD
    panel(ctx, 8, 8, 120, 50, 12, 'rgba(255,255,255,.9)'); text(ctx, '🎯 ' + g.score, 18, 32, 18, '#352d5c', 'left', 900); text(ctx, T('Mũi tên ', 'Arrow ') + Math.min(g.arrows, g.n + 1) + '/' + g.arrows, 18, 50, 11, '#655e85', 'left', 800);
    if (g.last) text(ctx, g.last[0], g.tx - 30, g.ty - 56, 22, g.last[1], 'center', 900);
    if (g.kb && !g.aim) text(ctx, T('↑↓ góc · ←→ lực · Space bắn', '↑↓ angle · ←→ power · Space shoot'), W / 2, H - 30, 11, '#2a6a3a', 'center', 800);
  }
});
function arrow(ctx, x, y, a, al) { ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(0, 0); ctx.stroke(); ctx.fillStyle = '#655e85'; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-5, -4); ctx.lineTo(-5, 4); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-40, -5); ctx.lineTo(-28, 0); ctx.lineTo(-40, 5); ctx.fill(); ctx.restore(); }
function shoot(g, ang, p) { if (g.arrow) return; const sp = 220 + p * 420; g.arrow = { x: AX + 10, y: AY + 20, px: AX + 10, py: AY + 20, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0 }; g.last = null; Hub.sound.tone(180, 0.1, 'triangle', 0.1); }
function hit(g, api, pts, yAt) { g.stuck = g.stuck.filter((s) => s.ground); g.stuck.push({ dy: yAt - g.ty, ang: Math.atan2(g.arrow.vy, g.arrow.vx) }); g.score += pts; g.last = [pts === 10 ? T('Hồng tâm! 10', 'Bullseye! 10') : '+' + pts, pts >= 9 ? '#e8536f' : '#352d5c']; api.P.burst(g.tx - 4, yAt, pts >= 9 ? '#f2c14e' : '#fff', pts >= 9 ? 18 : 6, 140, 200);
  Hub.sound.play(pts === 10 ? 'record' : pts >= 7 ? 'bonus' : 'click'); if (pts === 10) { g.bulls++; g.streak++; Hub.unlock('bull'); if (g.streak >= 3) Hub.unlock('triple'); } else g.streak = 0; next(g, api, true); }
function miss(g, api) { g.last = [T('Trượt!', 'Miss!'), '#9aa0b5']; g.streak = 0; Hub.sound.play('lose'); next(g, api, false); }
function next(g, api, hitIt) { g.arrow = null; g.n++; if (g.n >= g.arrows) { setTimeout(() => { if (window.__t.g !== g) return; if (g.score >= 80) Hub.unlock('s80'); api.end(g.score, { title: T('Hết tên!', 'Out of arrows!'), lines: [T('Hồng tâm: ', 'Bullseyes: ') + g.bulls], format: (v) => v + T(' điểm', ' pts') }); }, 700); return; } setTimeout(() => { if (api.state === 'run' && !g.arrow && window.__t.g === g) { g.stuck = g.stuck.filter((s) => s.ground).slice(-4); newTarget(g); } }, hitIt ? 900 : 500); }
