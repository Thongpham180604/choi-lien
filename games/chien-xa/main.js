// Chiến Xa Tí Hon – hai xe tăng đồ chơi đấu nhau giữa mê cung khối gỗ. Đạn nảy tường 2 lần; nhặt hộp quà để có khiên, đạn ba hoặc tăng tốc. Mỗi hiệp một bản đồ mới.
import { duel, Hub, T } from './duel.js';
const W = 360, H = 600, R = 13, TOP = 40, BOT = H - 10;
const MAPS = [
  [[60, 200, 60, 24], [240, 200, 60, 24], [150, 290, 60, 24], [60, 376, 60, 24], [240, 376, 60, 24]],
  [[40, 170, 24, 90], [296, 170, 24, 90], [40, 340, 24, 90], [296, 340, 24, 90], [130, 288, 100, 24]],
  [[110, 160, 140, 20], [110, 420, 140, 20], [168, 240, 24, 120], [40, 290, 60, 20], [260, 290, 60, 20]],
  [[70, 230, 20, 140], [270, 230, 20, 140], [140, 190, 80, 20], [140, 390, 80, 20]],
  [[30, 288, 90, 24], [240, 288, 90, 24], [168, 150, 24, 60], [168, 390, 24, 60], [100, 210, 20, 20], [240, 370, 20, 20]],
];
const PU = [['🛡️', 'shield'], ['✳️', 'tri'], ['⚡', 'fast']];
const hitRect = (x, y, r, w) => x + r > w[0] && x - r < w[0] + w[2] && y + r > w[1] && y - r < w[1] + w[3];
function clear(g, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8); for (let k = 1; k < n; k++) { const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n; if (g.walls.some((w) => hitRect(x, y, 3, w))) return false; } return true; }
function tank(ctx, t, col, dark) { ctx.save(); ctx.translate(t.x, t.y); if (t.shield > 0) { ctx.strokeStyle = 'rgba(90,216,208,.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, R + 7, 0, 7); ctx.stroke(); }
  ctx.rotate(t.a); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-R + 2, -R + 3, 2 * R, 2 * R); ctx.fillStyle = dark; ctx.fillRect(-R, -R, 2 * R, 5); ctx.fillRect(-R, R - 5, 2 * R, 5);
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-R + 2, -R + 4, 2 * R - 4, 2 * R - 8, 5); ctx.fill(); ctx.fillStyle = dark; ctx.fillRect(0, -3, R + 8, 6); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.fill(); ctx.restore(); }
duel({
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo để lái, chạm nhanh để bắn · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to drive, tap to fire · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để lái, chạm nhanh để bắn · đạn nảy tường!', 'Drag to drive, tap to fire · shots bounce!')),
  init: () => ({ n: 0, t: [], shots: [], walls: [], pu: null, put: 0 }),
  round(g) { g.walls = MAPS[g.n++ % MAPS.length]; g.shots = []; g.pu = null; g.put = 4; g.time = 0;
    g.t = [{ x: W / 2, y: BOT - 40, a: -Math.PI / 2, cd: 0.5, shield: 0, tri: 0, fast: 0 }, { x: W / 2, y: TOP + 40, a: Math.PI / 2, cd: 0.5, shield: 0, tri: 0, fast: 0 }]; },
  update(dt, g, ctl, api) { g.time += dt; g.lv = api.lv;
    g.t.forEach((t, i) => { const c = ctl[i], m = Math.hypot(c.x, c.y), sp = (t.fast > 0 ? 150 : 105) * Math.min(1, m);
      if (m > 0.15) { const ta = Math.atan2(c.y, c.x); let d = ta - t.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; t.a += Math.max(-9 * dt, Math.min(9 * dt, d)); const nx = t.x + Math.cos(t.a) * sp * dt, ny = t.y + Math.sin(t.a) * sp * dt;
        if (!g.walls.some((w) => hitRect(nx, t.y, R, w)) && nx > R && nx < W - R) t.x = nx; if (!g.walls.some((w) => hitRect(t.x, ny, R, w)) && ny > TOP + R && ny < BOT - R) t.y = ny; }
      t.cd -= dt; t.shield -= dt; t.tri -= dt; t.fast -= dt;
      if (c.a && t.cd <= 0) { t.cd = 0.45; const spread = t.tri > 0 ? [-0.25, 0, 0.25] : [0]; for (const o of spread) g.shots.push({ x: t.x + Math.cos(t.a) * (R + 8), y: t.y + Math.sin(t.a) * (R + 8), vx: Math.cos(t.a + o) * 260, vy: Math.sin(t.a + o) * 260, b: 2, o: i, life: 3 }); api.sound.tone(i ? 520 : 640, 0.05, 'square', 0.06); }
      if (g.pu && Math.hypot(g.pu.x - t.x, g.pu.y - t.y) < R + 12) { t[g.pu.k] = 6; api.sound.tone(990, 0.1, 'triangle', 0.08); api.P.burst(g.pu.x, g.pu.y, '#f2c14e', 14, 120, 0); g.pu = null; g.put = 6; if (api.cpu() && i === 0) Hub.unlock('loot'); } });
    const [a, b] = g.t, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < 2 * R && d > 0) { const o = (2 * R - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; b.x += dx / d * o; b.y += dy / d * o; }
    g.put -= dt; if (!g.pu && g.put <= 0) { for (let k = 0; k < 20; k++) { const x = 40 + Math.random() * (W - 80), y = H / 2 - 60 + Math.random() * 120; if (!g.walls.some((w) => hitRect(x, y, 16, w))) { g.pu = { x, y, k: PU[Math.floor(Math.random() * 3)][1] }; break; } } g.put = 5; }
    for (const s of g.shots) { s.life -= dt; const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt; let bx = nx < 4 || nx > W - 4 || g.walls.some((w) => hitRect(nx, s.y, 3, w)), by = ny < TOP || ny > BOT || g.walls.some((w) => hitRect(s.x, ny, 3, w));
      if (bx || by) { if (s.b-- <= 0) { s.life = 0; api.P.burst(s.x, s.y, '#a79fc0', 5, 60, 0); continue; } if (bx) s.vx = -s.vx; if (by) s.vy = -s.vy; api.sound.tone(300, 0.03, 'sine', 0.04); } else { s.x = nx; s.y = ny; }
      for (let i = 0; i < 2; i++) { const t = g.t[i]; if (s.life > 0 && Math.hypot(t.x - s.x, t.y - s.y) < R + 3 && !(s.o === i && s.b === 2)) { s.life = 0; if (t.shield > 0) { t.shield = 0; api.P.burst(t.x, t.y, '#5ad8d0', 14, 140, 0); continue; } api.P.burst(t.x, t.y, i ? '#e8536f' : '#7b68c8', 26, 200, 100); Hub.vibrate && Hub.vibrate(40);
        if (s.o === i) { if (api.cpu() && i === 1) Hub.unlock('oops'); return api.point(1 - i, T('Tự trúng đạn nảy!', 'Hit by own bounce!')); } if (api.cpu() && i === 1 && s.b < 2) Hub.unlock('bank'); return api.point(s.o, s.b < 2 ? T('Đạn nảy!', 'Bank shot!') : T('Trúng!', 'Direct hit!')); } } }
    g.shots = g.shots.filter((s) => s.life > 0); },
  ai(g) { const me = g.t[1], op = g.t[0]; if (!me) return null; const lv = g.lv || 1, see = clear(g, me.x, me.y, op.x, op.y);
    let tx = op.x, ty = op.y; if (g.pu && Math.hypot(g.pu.x - me.x, g.pu.y - me.y) < 140) { tx = g.pu.x; ty = g.pu.y; } else if (see && Math.hypot(op.x - me.x, op.y - me.y) < 150) { tx = me.x + (me.x - op.x); ty = me.y + (me.y - op.y) * 0.3; }
    for (const s of g.shots) if (s.o === 0 && Math.hypot(s.x - me.x, s.y - me.y) < 90) { tx = me.x + s.vy; ty = me.y - s.vx; }
    let dx = tx - me.x, dy = ty - me.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const aim = Math.atan2(op.y - me.y, op.x - me.x); let da = aim - me.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    if (see && Math.abs(da) > 0.15) return { x: Math.cos(aim) * 0.3, y: Math.sin(aim) * 0.3, a: false };
    return { x: dx * 0.8, y: dy * 0.8, a: see && Math.abs(da) < 0.2 && Math.random() < 0.12 + lv * 0.02 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#efe6d6'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#f7f0e2'; ctx.fillRect(0, TOP, W, BOT - TOP);
    ctx.strokeStyle = 'rgba(160,112,60,.12)'; ctx.lineWidth = 1; ctx.beginPath(); for (let y = TOP; y < BOT; y += 30) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    ctx.setLineDash([8, 8]); ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke(); ctx.setLineDash([]);
    for (const w of g.walls) { ctx.fillStyle = '#b98a55'; ctx.beginPath(); ctx.roundRect(w[0], w[1] + 3, w[2], w[3], 5); ctx.fill(); ctx.fillStyle = '#d9a86c'; ctx.beginPath(); ctx.roundRect(w[0], w[1], w[2], w[3], 5); ctx.fill(); }
    if (g.pu) { const p = PU.find((q) => q[1] === g.pu.k); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(g.pu.x - 13, g.pu.y - 13 + Math.sin(t * 4) * 2, 26, 26, 7); ctx.fill(); ctx.font = '16px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p[0], g.pu.x, g.pu.y + 1 + Math.sin(t * 4) * 2); }
    for (const s of g.shots) { ctx.fillStyle = s.o ? '#e8536f' : '#6c58bf'; ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, 7); ctx.fill(); }
    if (g.t.length) { tank(ctx, g.t[0], '#9d8be0', '#5a48a8'); tank(ctx, g.t[1], '#f08aa0', '#b8384f'); }
  }
});
