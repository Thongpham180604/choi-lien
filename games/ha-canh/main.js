// Hạ Cánh Mặt Trăng – điều khiển tàu đổ bộ đáp nhẹ nhàng xuống bãi đáp. Tiết kiệm nhiên liệu, coi chừng gió và địa hình hiểm trở.
import { arcade, Hub, T, text, panel, clamp } from './arcade.js';
const W = 360, H = 600;
function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function level(n) {
  const r = rng(n * 977 + 13); for (let k = 0; k < 6; k++) r(); const pts = [], seg = 18, padW = Math.max(36, 80 - n * 4), padAt = 2 + Math.floor(r() * (seg - 5));
  let y = 470 + r() * 60;
  for (let i = 0; i <= seg; i++) { const x = (i / seg) * W; if (i === padAt + 1) { pts.push([pts[pts.length - 1][0] + padW, pts[pts.length - 1][1]]); continue; } if (i !== padAt) y = clamp(y + (r() - 0.5) * (70 + n * 10), 300, 560); pts.push([x, y]); }
  const pad = { x1: pts[padAt][0], x2: pts[padAt][0] + padW, y: pts[padAt][1] };
  return { pts: pts.filter((p, i) => i === 0 || p[0] > pts[i - 1][0] - 0.1).sort((a, b) => a[0] - b[0]), pad, grav: 32 + n * 3, wind: n >= 3 ? (r() - 0.5) * (6 + n * 2) : 0, fuel: Math.max(60, 120 - n * 5) };
}
function groundY(lv, x) { const p = lv.pts; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const a = p[i - 1], b = p[i], t = (x - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * t; } return p[p.length - 1][1]; }
function spawn(g) { g.lv = level(g.n); g.s = { x: 60 + (g.n % 3) * 100, y: 70, vx: 20 * (g.n % 2 ? -1 : 1), vy: 0, a: 0, fuel: g.lv.fuel * (g.fuelK || 1), thrust: false }; g.res = null; g.resT = 0; }
arcade({
  W, H,
  perks: [['fuel', '⛽', 'Bình lớn', 'Big tank', '+10% nhiên liệu', '+10% fuel', 4, 50], ['life', '🚀', 'Tàu dự phòng', 'Spare lander', '+1 tàu đổ bộ', '+1 lander', 2, 120], ['gear', '🦿', 'Chân đế êm', 'Soft legs', 'Chịu va chạm mạnh hơn 10%', 'Tolerates 10% harder landings', 3, 70]],
  coins: (score) => score / 40,
  sub: () => T('Giữ để đẩy, kéo ngang để nghiêng · ↑ đẩy, ← → nghiêng', 'Hold to thrust, drag sideways to tilt · ↑ thrust, ← → tilt'),
  init(mode, api) { const g = { fuelK: 1 + api.perk('fuel') * 0.1, gearK: 1 + api.perk('gear') * 0.1, n: 1, lives: 3 + api.perk('life'), score: 0, touch: null, landed: 0 }; spawn(g); return g; },
  update(dt, g, api) {
    if (g.res) { g.resT -= dt; if (g.resT <= 0) { if (g.res === 'ok') { g.n++; spawn(g); } else if (g.lives <= 0) api.end(g.score, { title: T('Hết tàu đổ bộ', 'Out of landers'), lines: [T('Đáp thành công ', 'Landings: ') + g.landed] }); else spawn(g); } return; }
    const s = g.s, k = api.held, lv = g.lv;
    if (k.has('ArrowLeft') || k.has('KeyA')) s.a -= 2.4 * dt; if (k.has('ArrowRight') || k.has('KeyD')) s.a += 2.4 * dt;
    if (g.touch) s.a += (clamp(g.touch.dx / 70, -1, 1) * 1.45 - s.a) * Math.min(1, dt * 8);
    s.a = clamp(s.a, -1.6, 1.6);
    s.thrust = s.fuel > 0 && (k.has('ArrowUp') || k.has('KeyW') || k.has('Space') || !!g.touch);
    if (s.thrust) { s.vx += Math.sin(s.a) * 90 * dt; s.vy -= Math.cos(s.a) * 90 * dt; s.fuel = Math.max(0, s.fuel - 12 * dt); if (Math.random() < 0.6) api.P.burst(s.x - Math.sin(s.a) * 16, s.y + Math.cos(s.a) * 16, Math.random() < 0.5 ? '#f29c3c' : '#f2c14e', 1, 60, 0); }
    s.vy += lv.grav * dt; s.vx += lv.wind * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < 0) s.x += W; if (s.x > W) s.x -= W;
    if (s.y < -200) s.vy = Math.max(s.vy, 0);
    const foot = s.y + 14, gy = Math.min(groundY(lv, s.x - 10), groundY(lv, s.x + 10), groundY(lv, s.x));
    if (foot >= gy) {
      const onPad = s.x - 10 >= lv.pad.x1 - 2 && s.x + 10 <= lv.pad.x2 + 2, soft = Math.abs(s.vy) < 42 * (g.gearK || 1) && Math.abs(s.vx) < 26 * (g.gearK || 1) && Math.abs(s.a) < 0.22 * (g.gearK || 1);
      if (onPad && soft) { s.y = lv.pad.y - 14; const pts = 100 + Math.round(s.fuel * 3) + (Math.abs(s.vy) < 15 ? 100 : 0); g.score += pts * (1 + Math.floor(g.n / 4)); g.landed++; g.res = 'ok'; g.resT = 1.8; Hub.sound.play('win'); api.P.text(s.x, s.y - 40, '+' + pts, '#3fb47a'); if (Math.abs(s.vy) < 15) Hub.unlock('feather'); if (g.n >= 5) Hub.unlock('l5'); if (g.n >= 10) Hub.unlock('l10'); }
      else { g.lives--; g.res = 'crash'; g.resT = 1.8; api.P.burst(s.x, s.y, '#f29c3c', 40, 220, 300); api.shake(10); Hub.vibrate(100); Hub.sound.play('lose'); g.why = !onPad ? T('Trượt bãi đáp', 'Missed the pad') : Math.abs(s.a) >= 0.22 ? T('Nghiêng quá', 'Too tilted') : T('Rơi quá nhanh', 'Too fast'); }
    }
  },
  down(x, y, g) { g.touch = { x0: x, dx: 0 }; },
  move(x, y, d, g) { if (d && g.touch) g.touch.dx = x - g.touch.x0; },
  up(x, y, g) { g.touch = null; },
  draw(ctx, g, api) {
    ctx.fillStyle = '#16122b'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 50; i++) ctx.fillRect((i * 89) % W, (i * 41) % 420, (i % 3) ? 1 : 2, (i % 3) ? 1 : 2);
    ctx.fillStyle = '#cfc7e6'; ctx.beginPath(); ctx.arc(290, 130, 22, 0, 7); ctx.fill(); ctx.fillStyle = '#b5abd3'; ctx.beginPath(); ctx.arc(283, 125, 5, 0, 7); ctx.arc(296, 139, 4, 0, 7); ctx.fill();
    const lv = g.lv; ctx.fillStyle = '#5a5180'; ctx.beginPath(); ctx.moveTo(0, H); for (const p of lv.pts) ctx.lineTo(p[0], p[1]); ctx.lineTo(W, H); ctx.fill(); ctx.strokeStyle = '#8d84aa'; ctx.lineWidth = 2; ctx.beginPath(); lv.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.stroke();
    ctx.fillStyle = '#5ad8d0'; ctx.fillRect(lv.pad.x1, lv.pad.y - 3, lv.pad.x2 - lv.pad.x1, 6); const bl = Math.sin(api.t * 6) > 0; ctx.fillStyle = bl ? '#f2c14e' : '#8d84aa'; ctx.fillRect(lv.pad.x1, lv.pad.y - 12, 3, 9); ctx.fillRect(lv.pad.x2 - 3, lv.pad.y - 12, 3, 9);
    const s = g.s;
    if (!(g.res === 'crash')) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
      if (s.thrust) { ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(6, 12); ctx.lineTo(0, 22 + Math.random() * 10); ctx.fill(); }
      ctx.strokeStyle = '#c9bfe0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-8, 6); ctx.lineTo(-13, 14); ctx.moveTo(8, 6); ctx.lineTo(13, 14); ctx.stroke();
      ctx.fillStyle = '#e4e0f2'; ctx.beginPath(); ctx.roundRect(-11, -2, 22, 12, 3); ctx.fill(); ctx.fillStyle = '#a99be0'; ctx.beginPath(); ctx.arc(0, -6, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.arc(0, -7, 4.5, 0, 7); ctx.fill(); ctx.restore(); }
    if (s.y < 0 && g.res !== 'crash') { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(s.x, 84); ctx.lineTo(s.x - 9, 100); ctx.lineTo(s.x + 9, 100); ctx.fill(); text(ctx, Math.round(-s.y) + ' m', s.x, 116, 11, '#f2c14e', 'center', 800); }
    // bảng đồng hồ
    panel(ctx, 10, 10, 160, 66, 12, 'rgba(255,255,255,.1)');
    const vOk = Math.abs(s.vy) < 42, hOk = Math.abs(s.vx) < 26, aOk = Math.abs(s.a) < 0.22;
    text(ctx, T('Rơi ', 'Fall ') + Math.round(s.vy), 20, 30, 12, vOk ? '#9ed8a8' : '#f6a6c5', 'left', 800); text(ctx, T('Trôi ', 'Drift ') + Math.round(s.vx), 92, 30, 12, hOk ? '#9ed8a8' : '#f6a6c5', 'left', 800);
    text(ctx, T('Nghiêng ', 'Tilt ') + Math.round(s.a * 57) + '°', 20, 48, 12, aOk ? '#9ed8a8' : '#f6a6c5', 'left', 800); if (lv.wind) text(ctx, T('Gió ', 'Wind ') + (lv.wind > 0 ? '→' : '←') + Math.abs(lv.wind).toFixed(0), 92, 48, 12, '#c9b8ff', 'left', 800);
    panel(ctx, 20, 58, 140, 8, 4, 'rgba(255,255,255,.15)'); panel(ctx, 20, 58, 140 * s.fuel / lv.fuel, 8, 4, s.fuel < lv.fuel * 0.25 ? '#e8536f' : '#f2c14e');
    text(ctx, String(g.score), W - 16, 32, 22, '#fff', 'right', 900); text(ctx, T('Màn ', 'Level ') + g.n + '  ' + '▲'.repeat(Math.max(0, g.lives)), W - 16, 54, 12, '#c9b8ff', 'right', 800);
    if (g.res) text(ctx, g.res === 'ok' ? T('Đáp an toàn!', 'Safe landing!') : g.why, W / 2, 200, 26, g.res === 'ok' ? '#9ed8a8' : '#f6a6c5', 'center', 900);
  }
});
