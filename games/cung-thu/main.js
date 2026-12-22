// Cung Thủ – kéo về phía sau để giương cung, thả tay để bắn. Tính cả gió và khoảng cách để trúng hồng tâm!
import { arcade, Hub, T, text, panel, rand, clamp } from './arcade.js';
let W = 360, H = 600, GY = 470, AY = GY - 58; const AX = 46, G = 260, ARROWS = 10;
// [w20] sân co giãn: mặt đất cách đáy 130, bia xa hơn khi sân rộng
function relay() { GY = H - 130; AY = GY - 58; BG = null; }
const need = (g) => Math.ceil(g.per * Math.min(8.6, 4.6 + g.round * 0.5)); // điểm cần đạt để qua vòng
function newTarget(g) { g.ts = Math.max(0.62, 1 - (g.round - 1) * 0.045); { const k = W / 360; g.tx = rand(Math.min(W - 60, (190 + g.round * 8) * k), W - 30); g.ty = rand(Math.min(220, GY - 140), GY - 70); } const wa = Math.min(g.mode === 'pro' ? 95 : 70, (24 + g.round * 6) * (g.mode === 'pro' ? 1.3 : 1)); g.wind = Math.round(rand(-wa, wa)) * (g.n < 2 ? 0 : 1); g.tvy = g.mode !== 'still' ? rand(40, 75) * (1 + g.round * 0.1) * (Math.random() < 0.5 ? 1 : -1) : 0; }
arcade({
  fluid: { minH: 460, maxW: 900, maxH: 800 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  W, H, modes: [['still', 'Bia đứng yên', 'Still target'], ['move', 'Bia di động', 'Moving target'], ['pro', 'Cao thủ', 'Pro']],
  sub: (m) => m === 'pro' ? T('Gió giật, bia chạy, 7 giây mỗi mũi tên!', 'Gusty wind, moving target, 7 s per arrow!') : T('Kéo lùi để giương cung, thả để bắn · đủ điểm mỗi vòng để đi tiếp', 'Drag back to draw, release to shoot · score enough each round to go on'),
  bestFmt: (v) => v + T(' điểm', ' pts'),
  startOnTap: false,
  perks: [['calm', '🍃', 'Đọc gió', 'Wind reader', 'Gió yếu đi 15%', 'Wind 15% weaker', 3, 50], ['aim', '🔭', 'Ống ngắm', 'Scope', 'Vệt ngắm dài hơn', 'Longer aiming guide', 3, 40], ['extra', '🏹', 'Thêm tên', 'Extra arrow', '+1 mũi tên dự phòng mỗi ván', '+1 spare arrow per run', 3, 80]],
  coins: (score) => score / 3,
  init(mode, api) { const g = { mode, n: 0, round: 1, rn: 0, rs: 0, per: 5, spare: api.perk('extra'), ts: 1, arrows: ARROWS + api.perk('extra'), calm: 1 - api.perk('calm') * 0.15, guide: 9 + api.perk('aim') * 5, score: 0, aim: null, arrow: null, stuck: [], tx: 280, ty: 360, wind: 0, tvy: 0, last: null, bulls: 0, streak: 0, kbA: -0.5, kbP: 0.6 }; newTarget(g); return g; },
  down(x, y, g) { if (g.arrow) return; g.aim = { x0: x, y0: y, x, y }; },
  move(x, y, d, g) { if (d && g.aim) { g.aim.x = x; g.aim.y = y; } },
  up(x, y, g, api) { if (!g.aim) return; const a = g.aim; g.aim = null; const dx = a.x0 - a.x, dy = a.y0 - a.y, p = Math.min(1, Math.hypot(dx, dy) / 150); if (p < 0.12) return; shoot(g, Math.atan2(dy, dx), p); },
  key(c, g) { if (g.arrow) return; if (c === 'ArrowUp' || c === 'KeyW') g.kbA = Math.max(-1.4, g.kbA - 0.03); if (c === 'ArrowDown' || c === 'KeyS') g.kbA = Math.min(0.6, g.kbA + 0.03); if (c === 'ArrowRight' || c === 'KeyD') g.kbP = Math.min(1, g.kbP + 0.03); if (c === 'ArrowLeft' || c === 'KeyA') g.kbP = Math.max(0.15, g.kbP - 0.03); g.kb = true; if (c === 'Space' || c === 'Enter') shoot(g, g.kbA, g.kbP); },
  update(dt, g, api) {
    // [w21] Cao thủ: bia di động + gió giật thay đổi liên tục + đồng hồ 7 giây mỗi mũi tên
    if (g.mode === 'pro' && !g.arrow) { g.clock = (g.clock ?? 7) - dt; if (g.clock <= 0) { g.clock = 7; g.aim = null; g.last = [T('Hết giờ!', 'Too slow!'), '#e8536f']; g.streak = 0; Hub.sound.play('lose'); return next(g, api, false); } }
    if (g.mode === 'pro') g.gust = Math.sin(api.t * 0.9) * 0.45 + Math.sin(api.t * 2.3) * 0.2;
    if (g.mode !== 'still') { g.ty += g.tvy * dt; if (g.ty < 200 || g.ty > GY - 60) { g.tvy *= -1; g.ty = clamp(g.ty, 200, GY - 60); } }
    const a = g.arrow; if (!a) return;
    a.vx += g.wind * g.calm * (1 + (g.gust || 0)) * dt * 1.4; a.vy += G * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.t += dt;
    // chạm bia (bia là đĩa đứng nhìn nghiêng: hình elip dẹt)
    if (a.x >= g.tx - 4 && a.px < g.tx - 4) { const yAt = a.py + (a.y - a.py) * ((g.tx - 4 - a.px) / (a.x - a.px)), off = Math.abs(yAt - g.ty);
      if (off <= 44 * g.ts) { const ring = Math.min(9, Math.floor(off / (4.4 * g.ts))), pts = 10 - ring; hit(g, api, pts, yAt); return; } }
    a.px = a.x; a.py = a.y;
    if (a.y >= GY || a.x > W + 30 || a.x < -30 || a.t > 6) { if (a.y >= GY) g.stuck.push({ x: a.x, y: GY, ang: Math.atan2(a.vy, a.vx), ground: true }); miss(g, api); }
  },
  draw(ctx, g, api) {
    const fdt = Math.min(0.05, Math.max(0, api.t - (g.lt ?? api.t))); g.lt = api.t;
    const sc = Math.min(3, Math.max(1, ctx.getTransform().a)); if (!BG || BG.sc !== sc) BG = scene(sc); ctx.drawImage(BG, 0, 0, W, H);
    // mây trôi theo gió
    g.cx = ((g.cx || 0) + (8 + g.wind * 0.4) * fdt + W + 120) % (W + 120); ctx.fillStyle = 'rgba(255,255,255,.85)'; for (const [ox, oy, k] of [[0, 175, 1], [190, 140, 0.8]]) { const cx = (g.cx + ox) % (W + 120) - 60; ctx.beginPath(); ctx.arc(cx, oy, 14 * k, 0, 7); ctx.arc(cx + 18 * k, oy - 7 * k, 18 * k, 0, 7); ctx.arc(cx + 38 * k, oy, 13 * k, 0, 7); ctx.fill(); }
    // gió
    if (g.mode === 'pro' && !g.arrow && api.state === 'run') { const c = Math.max(0, g.clock ?? 7); text(ctx, '⏱ ' + c.toFixed(1), W / 2, 124, 16, c < 2.5 ? '#e8536f' : '#352d5c', 'center', 900); }
    panel(ctx, W / 2 - 70, 70, 140, 34, 17, 'rgba(255,255,255,.85)'); text(ctx, g.wind === 0 ? T('Lặng gió', 'No wind') : '💨 ' + Math.round(Math.abs(g.wind * g.calm * (1 + (g.gust || 0)))) + ' ' + (g.wind > 0 ? '→' : '←'), W / 2, 93, 14, '#352d5c', 'center', 800);
    // bia
    ctx.fillStyle = 'rgba(40,60,30,.25)'; ctx.beginPath(); ctx.ellipse(g.tx + 8, GY + 3, 22, 5, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#7a5434'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(g.tx + 4, g.ty + 10); ctx.lineTo(g.tx - 8, GY); ctx.moveTo(g.tx + 6, g.ty + 10); ctx.lineTo(g.tx + 22, GY); ctx.stroke(); ctx.strokeStyle = '#a77a4c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(g.tx + 5, g.ty + 10); ctx.lineTo(g.tx + 6, GY); ctx.stroke(); ctx.lineCap = 'butt'; ctx.fillStyle = '#d9b26a'; ctx.beginPath(); ctx.ellipse(g.tx + 3, g.ty, Math.max(3, 46 * g.ts * 0.3), 46 * g.ts, 0, 0, 7); ctx.fill();
    const RC = ['#fff', '#fff', '#352d5c', '#352d5c', '#4a8fe0', '#4a8fe0', '#e8536f', '#e8536f', '#f2c14e', '#f2c14e'];
    if (g.hitT > 0) g.hitT -= fdt; const wob = g.hitT > 0 ? Math.sin(g.hitT * 60) * g.hitT * 6 : 0; ctx.save(); ctx.translate(wob, 0);
    for (let k = 0; k < 10; k++) { const r = (44 - k * 4.4) * g.ts; ctx.fillStyle = RC[k]; ctx.beginPath(); ctx.ellipse(g.tx, g.ty, Math.max(2, r * 0.22), r, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.25)'; ctx.lineWidth = 0.6; ctx.stroke(); }
    ctx.restore();
    for (const s of g.stuck) arrow(ctx, s.ground ? s.x : g.tx - 4, s.ground ? s.y : g.ty + s.dy, s.ang, 0.85);
    // cung thủ
    ctx.fillStyle = 'rgba(40,60,30,.25)'; ctx.beginPath(); ctx.ellipse(AX, GY + 2, 22, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8a6440'; ctx.beginPath(); ctx.roundRect(AX - 22, AY + 6, 10, 30, 4); ctx.fill(); ctx.fillStyle = '#e8536f'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(AX - 20 + k * 3, AY + 6); ctx.lineTo(AX - 22 + k * 3, AY - 2); ctx.lineTo(AX - 17 + k * 3, AY + 6); ctx.fill(); }
    ctx.fillStyle = '#3d3560'; ctx.fillRect(AX - 10, AY + 48, 8, 12); ctx.fillRect(AX + 2, AY + 48, 8, 12); ctx.fillStyle = '#5a48a8'; ctx.beginPath(); ctx.roundRect(AX - 14, AY + 10, 28, 42, 10); ctx.fill(); ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.roundRect(AX - 14, AY + 10, 24, 38, 10); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.fillRect(AX - 14, AY + 34, 28, 4);
    ctx.fillStyle = '#f3dcc0'; ctx.beginPath(); ctx.arc(AX, AY, 13, 0, 7); ctx.fill(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.moveTo(AX - 15, AY - 4); ctx.quadraticCurveTo(AX, AY - 26, AX + 15, AY - 4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(AX - 6, AY - 14); ctx.lineTo(AX - 18, AY - 24); ctx.lineTo(AX - 9, AY - 10); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(AX + 5, AY - 1, 2, 0, 7); ctx.fill();
    let ang = g.kbA, pow = g.kbP; if (g.aim) { const dx = g.aim.x0 - g.aim.x, dy = g.aim.y0 - g.aim.y; ang = Math.atan2(dy, dx); pow = Math.min(1, Math.hypot(dx, dy) / 150); }
    const showAim = g.aim || (g.kb && !g.arrow);
    ctx.save(); ctx.translate(AX + 10, AY + 20); ctx.rotate(ang); ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 26, -1.2, 1.2); ctx.stroke();
    const pull = showAim ? pow * 22 : 0; ctx.strokeStyle = '#655e85'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(Math.cos(-1.2) * 26, Math.sin(-1.2) * 26); ctx.lineTo(-pull, 0); ctx.lineTo(Math.cos(1.2) * 26, Math.sin(1.2) * 26); ctx.stroke(); ctx.restore();
    if (showAim && !g.arrow) { arrow(ctx, AX + 10 + Math.cos(ang) * (24 - pull), AY + 20 + Math.sin(ang) * (24 - pull), ang, 1);
      // vệt ngắm ngắn (không tính gió)
      ctx.fillStyle = 'rgba(108,88,191,.5)'; let x = AX + 10, y = AY + 20, vx = Math.cos(ang) * (220 + pow * 420), vy = Math.sin(ang) * (220 + pow * 420); for (let k = 0; k < g.guide; k++) { for (let s = 0; s < 4; s++) { vy += G * 0.02; x += vx * 0.02; y += vy * 0.02; } ctx.beginPath(); ctx.arc(x, y, Math.max(1, 2.5 - k * 0.1), 0, 7); ctx.fill(); }
      text(ctx, Math.round(pow * 100) + '%', AX + 10, AY - 26, 12, '#6c58bf', 'center', 900); }
    if (g.arrow) { const a = g.arrow; (a.tr = a.tr || []).push([a.x, a.y]); if (a.tr.length > 14) a.tr.shift(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); a.tr.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); arrow(ctx, a.x, a.y, Math.atan2(a.vy, a.vx), 1); }
    // HUD
    panel(ctx, 8, 8, 128, 56, 12, 'rgba(255,255,255,.9)'); text(ctx, '🎯 ' + g.score, 18, 32, 18, '#352d5c', 'left', 900); text(ctx, T('Vòng ', 'Round ') + g.round + ' · ' + T('tên ', 'arrow ') + Math.min(g.per, g.rn + 1) + '/' + g.per + (g.spare ? ' +' + g.spare : ''), 18, 52, 11, '#655e85', 'left', 800);
    const nd = need(g), pr = Math.min(1, g.rs / nd); panel(ctx, W - 128, 8, 120, 56, 12, 'rgba(255,255,255,.9)'); text(ctx, T('Cần ', 'Need ') + g.rs + '/' + nd, W - 68, 30, 13, pr >= 1 ? '#3fb47a' : '#352d5c', 'center', 900); ctx.fillStyle = '#e3dcef'; ctx.beginPath(); ctx.roundRect(W - 118, 42, 100, 8, 4); ctx.fill(); ctx.fillStyle = pr >= 1 ? '#3fb47a' : '#f29c3c'; ctx.beginPath(); ctx.roundRect(W - 118, 42, Math.max(8, 100 * pr), 8, 4); ctx.fill();
    for (let k = 0; k < g.per - g.rn; k++) { const x = 16 + k * 9; ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, GY + 20); ctx.lineTo(x, GY + 48); ctx.stroke(); ctx.fillStyle = '#655e85'; ctx.beginPath(); ctx.moveTo(x, GY + 15); ctx.lineTo(x - 3, GY + 22); ctx.lineTo(x + 3, GY + 22); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(x, GY + 42); ctx.lineTo(x - 3.5, GY + 50); ctx.lineTo(x, GY + 47); ctx.lineTo(x + 3.5, GY + 50); ctx.fill(); }
    if (g.banner > 0) { g.banner -= fdt; ctx.globalAlpha = Math.min(1, g.banner * 2); panel(ctx, 40, 200, W - 80, 64, 18, 'rgba(255,255,255,.95)'); text(ctx, g.bannerT, W / 2, 238, 18, '#6c58bf', 'center', 900); ctx.globalAlpha = 1; }
    if (g.last) { ctx.font = '900 20px sans-serif'; const lw = ctx.measureText(g.last[0]).width; text(ctx, g.last[0], clamp(g.tx - 30, lw / 2 + 8, W - lw / 2 - 8), g.ty - 56 * g.ts - 12, 20, g.last[1], 'center', 900); }
    if (g.kb && !g.aim) text(ctx, T('↑↓ góc · ←→ lực · Space bắn', '↑↓ angle · ←→ power · Space shoot'), W / 2, H - 30, 11, '#2a6a3a', 'center', 800);
  }
});
var BG = null;
function scene(sc) {
  const c = document.createElement('canvas'); c.width = W * sc; c.height = H * sc; c.sc = sc; const x = c.getContext('2d'); x.scale(sc, sc);
  const sky = x.createLinearGradient(0, 0, 0, GY); sky.addColorStop(0, '#bfe3ff'); sky.addColorStop(0.7, '#fff1dc'); sky.addColorStop(1, '#ffe7c4'); x.fillStyle = sky; x.fillRect(0, 0, W, GY);
  const sun = x.createRadialGradient(W - 70, GY - 280, 4, W - 70, GY - 280, 70); sun.addColorStop(0, 'rgba(255,236,170,1)'); sun.addColorStop(0.3, 'rgba(255,220,140,.6)'); sun.addColorStop(1, 'rgba(255,220,140,0)'); x.fillStyle = sun; x.fillRect(W - 160, GY - 360, 180, 170);
  x.save(); x.scale(W / 360, 1); x.fillStyle = '#b5d9c8'; x.beginPath(); x.moveTo(0, GY - 70); x.lineTo(60, GY - 120); x.lineTo(130, GY - 60); x.lineTo(210, GY - 135); x.lineTo(300, GY - 70); x.lineTo(360, GY - 100); x.lineTo(360, GY); x.lineTo(0, GY); x.fill();
  x.fillStyle = '#c9e7b5'; x.beginPath(); x.ellipse(90, GY, 160, 50, 0, Math.PI, 0); x.fill(); x.beginPath(); x.ellipse(300, GY, 140, 40, 0, Math.PI, 0); x.fill();
  for (const [tx, th] of [[150, 46], [175, 34], [250, 40]]) { x.fillStyle = '#8a6440'; x.fillRect(tx - 2, GY - th * 0.5, 4, th * 0.5); x.fillStyle = '#7fbf86'; x.beginPath(); x.ellipse(tx, GY - th * 0.6, th * 0.3, th * 0.45, 0, 0, 7); x.fill(); }
  x.restore(); const gr = x.createLinearGradient(0, GY, 0, H); gr.addColorStop(0, '#9ed8a8'); gr.addColorStop(1, '#78b884'); x.fillStyle = gr; x.fillRect(0, GY, W, H - GY); x.fillStyle = '#8bc996'; for (let i = 0; i < W; i += 14) x.fillRect(i, GY, 7, 4);
  return c;
}
function arrow(ctx, x, y, a, al) { ctx.save(); ctx.globalAlpha = al; ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(0, 0); ctx.stroke(); ctx.fillStyle = '#655e85'; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-5, -4); ctx.lineTo(-5, 4); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-40, -5); ctx.lineTo(-28, 0); ctx.lineTo(-40, 5); ctx.fill(); ctx.restore(); }
function shoot(g, ang, p) { if (g.arrow) return; const sp = 220 + p * 420; g.arrow = { x: AX + 10, y: AY + 20, px: AX + 10, py: AY + 20, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, t: 0 }; g.last = null; Hub.sound.tone(180, 0.1, 'triangle', 0.1); }
function hit(g, api, pts, yAt) { g.stuck = g.stuck.filter((s) => s.ground); g.stuck.push({ dy: yAt - g.ty, ang: Math.atan2(g.arrow.vy, g.arrow.vx) }); const bonus = pts === 10 && g.streak >= 1 ? Math.min(5, g.streak) * 2 : 0; g.score += pts + bonus; g.rs += pts; g.hitT = 0.35; api.shake(pts >= 9 ? 3 : 1); g.last = [pts === 10 ? T('Hồng tâm! 10', 'Bullseye! 10') + (bonus ? ' +' + bonus : '') : '+' + pts, pts >= 9 ? '#e8536f' : '#352d5c']; api.P.burst(g.tx - 4, yAt, pts >= 9 ? '#f2c14e' : '#fff', pts >= 9 ? 18 : 6, 140, 200);
  Hub.sound.play(pts === 10 ? 'record' : pts >= 7 ? 'bonus' : 'click'); if (pts === 10) { g.bulls++; g.streak++; Hub.unlock('bull'); if (g.bulls >= 10) Hub.unlock('bull10'); if (g.streak >= 3) Hub.unlock('triple'); } else g.streak = 0; next(g, api, true); }
function miss(g, api) { g.last = [T('Trượt!', 'Miss!'), '#9aa0b5']; g.streak = 0; Hub.sound.play('lose'); next(g, api, false); }
function next(g, api, hitIt) { g.arrow = null; g.clock = 7; g.n++; g.rn++;
  if (!hitIt && g.spare > 0 && g.rn >= g.per && g.rs < need(g)) { g.spare--; g.rn--; g.banner = 1.4; g.bannerT = T('Dùng tên dự phòng!', 'Spare arrow used!'); }
  if (g.rn >= g.per && g.rs >= need(g)) { g.round++; g.rn = 0; g.rs = 0; g.banner = 1.6; g.bannerT = T('Qua vòng! Vòng ', 'Round cleared! Round ') + g.round; if (g.round >= 5) Hub.unlock('r5'); if (g.round >= 10) Hub.unlock('r10'); Hub.sound.play('win'); api.P.burst(W / 2, 230, '#f2c14e', 30, 200, 120); }
  if (g.rn >= g.per) { setTimeout(() => { if (window.__t.g !== g) return; if (g.score >= 80) Hub.unlock('s80'); api.end(g.score, { title: T('Chưa đủ điểm qua vòng!', 'Not enough to clear the round!'), lines: [T('Tới vòng ', 'Reached round ') + g.round + T(' · hồng tâm: ', ' · bullseyes: ') + g.bulls], format: (v) => v + T(' điểm', ' pts') }); }, 700); return; } setTimeout(() => { if (api.state === 'run' && !g.arrow && window.__t.g === g) { g.stuck = g.stuck.filter((s) => s.ground).slice(-4); newTarget(g); } }, hitIt ? 900 : 500); }
