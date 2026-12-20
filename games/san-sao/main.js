// Săn Sao – sao rơi khắp sân, hai người tự do chạy nhặt. Lao vào đối thủ để làm rơi sao của họ! Nam châm hút sao, sao băng đáng 5. Ai gom đủ 20 sao trước thắng hiệp.
import { duel, Hub, T, icon } from './duel.js';
import { baked } from './kit.js';
import { bong } from './kit.js';
const W = 360, H = 600, R = 16, GOAL = 20, TOP = 36, BOT = H - 10;
function star(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
function spawn(g, x, y, v, vx = 0, vy = 0) { g.s.push({ x: x ?? 24 + Math.random() * (W - 48), y: y ?? TOP + 20 + Math.random() * (BOT - TOP - 40), v, vx, vy, t: 0 }); }
// Nền vũ trụ + tinh vân dựng sẵn một lần (trước đây tạo 3 gradient mỗi khung hình)
const BG = baked(W, H, (c) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b2546'); gr.addColorStop(1, '#40366b'); c.fillStyle = gr; c.fillRect(0, 0, W, H); const neb = c.createRadialGradient(W * 0.3, H * 0.35, 10, W * 0.3, H * 0.35, 220); neb.addColorStop(0, 'rgba(255,120,200,.18)'); neb.addColorStop(1, 'rgba(255,120,200,0)'); c.fillStyle = neb; c.fillRect(0, 0, W, H); const neb2 = c.createRadialGradient(W * 0.75, H * 0.7, 10, W * 0.75, H * 0.7, 200); neb2.addColorStop(0, 'rgba(90,216,208,.15)'); neb2.addColorStop(1, 'rgba(90,216,208,0)'); c.fillStyle = neb2; c.fillRect(0, 0, W, H); });
duel({
  W, H, split: 'tb', rounds: 3,
  hint: (m) => (m === 'duo' ? T('Kéo để chạy, chạm nhanh để lao · đâm trúng đối thủ làm rơi sao · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to run, tap to dash · ram your rival to spill their stars · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để chạy, chạm nhanh để lao vào đối thủ cho rơi sao', 'Drag to run, tap to dash into your rival to spill stars')),
  init: () => ({ p: [], s: [], mag: null }),
  round(g) { g.s = []; g.mag = null; g.mt = 6; g.p = [{ x: W / 2, y: BOT - 60, vx: 0, vy: 0, n: 0, dash: 0, cd: 0, mag: 0, inv: 0 }, { x: W / 2, y: TOP + 60, vx: 0, vy: 0, n: 0, dash: 0, cd: 0, mag: 0, inv: 0 }]; for (let k = 0; k < 6; k++) spawn(g, null, null, 1); g.st = 0; },
  update(dt, g, ctl, api) { g.lv = api.lv; g.st -= dt; if (g.st <= 0 && g.s.length < 12) { g.st = 0.7; spawn(g, null, null, Math.random() < 0.08 ? 5 : 1); }
    g.mt -= dt; if (!g.mag && g.mt <= 0) { g.mag = { x: 40 + Math.random() * (W - 80), y: H / 2 + (Math.random() - 0.5) * 200 }; g.mt = 12; }
    g.p.forEach((p, i) => { const c = ctl[i]; p.cd -= dt; p.dash -= dt; p.mag -= dt; p.inv -= dt; if (c.a && p.cd <= 0) { p.dash = 0.3; p.cd = 1.6; let ux = c.x, uy = c.y, m = Math.hypot(ux, uy); if (m < 0.1) { ux = 0; uy = i ? 1 : -1; m = 1; } p.vx += ux / m * 420; p.vy += uy / m * 420; api.sound.tone(420, 0.05, 'sine', 0.06); }
      p.vx += c.x * 1100 * dt; p.vy += c.y * 1100 * dt; const k = Math.exp(-4 * dt); p.vx *= k; p.vy *= k; p.x = Math.max(R, Math.min(W - R, p.x + p.vx * dt)); p.y = Math.max(TOP + R, Math.min(BOT - R, p.y + p.vy * dt));
      if (g.mag && Math.hypot(g.mag.x - p.x, g.mag.y - p.y) < R + 14) { p.mag = 6; g.mag = null; api.sound.tone(990, 0.1, 'triangle', 0.08); }
      for (const s of g.s) { if (s.dead || s.t < 0.35) continue; const d = Math.hypot(s.x - p.x, s.y - p.y); if (p.mag > 0 && d < 120) { s.x += (p.x - s.x) * 4 * dt; s.y += (p.y - s.y) * 4 * dt; }
        if (d < R + 10) { s.dead = true; p.n += s.v; api.P.burst(s.x, s.y, s.v > 1 ? '#ff9ad5' : '#f2c14e', 6 + s.v * 2, 100, 0); api.sound.tone(700 + p.n * 15, 0.04, 'triangle', 0.06); if (p.n >= GOAL) { if (api.cpu() && i === 0 && g.p[1].n === 0) Hub.unlock('sweep'); return api.point(i, p.n + ' ⭐'); } } } });
    if (g.p.length < 2) return; const [a, b] = g.p, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < 2 * R && d > 0) { const nx = dx / d, ny = dy / d, o = (2 * R - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      for (const [att, vic] of [[a, b], [b, a]]) if (att.dash > 0 && vic.inv <= 0 && vic.n > 0) { const lose = Math.min(vic.n, 3 + Math.floor(vic.n / 5)); vic.n -= lose; vic.inv = 1; for (let k = 0; k < lose; k++) { const an = Math.random() * 7; spawn(g, vic.x, vic.y, 1, Math.cos(an) * 160, Math.sin(an) * 160); } api.P.burst(vic.x, vic.y, '#f2c14e', 16, 160, 0); api.sound.tone(200, 0.1, 'square', 0.07); if (api.cpu() && att === a) Hub.unlock('thief'); }
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { a.vx += rv * nx; a.vy += rv * ny; b.vx -= rv * nx; b.vy -= rv * ny; } }
    for (const s of g.s) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= Math.exp(-3 * dt); s.vy *= Math.exp(-3 * dt); s.x = Math.max(12, Math.min(W - 12, s.x)); s.y = Math.max(TOP + 12, Math.min(BOT - 12, s.y)); }
    g.s = g.s.filter((s) => !s.dead); },
  ai(g) { const me = g.p[1], op = g.p[0]; if (!me) return null; const lv = g.lv || 1; let tx = W / 2, ty = H / 2, bd = 1e9;
    for (const s of g.s) { const d = Math.hypot(s.x - me.x, s.y - me.y) / s.v + (Math.hypot(s.x - op.x, s.y - op.y) < 40 ? 80 : 0); if (d < bd) { bd = d; tx = s.x; ty = s.y; } }
    if (g.mag && Math.hypot(g.mag.x - me.x, g.mag.y - me.y) < 160) { tx = g.mag.x; ty = g.mag.y; }
    const od = Math.hypot(op.x - me.x, op.y - me.y), hunt = op.n >= 4 && od < 120 && me.cd <= 0; if (hunt) { tx = op.x; ty = op.y; }
    const dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy) || 1, sp = 0.7 + lv * 0.03; return { x: dx / d * sp, y: dy / d * sp, a: hunt && od < 70 && Math.random() < 0.15 + lv * 0.03 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    BG(ctx);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 40; k++) { ctx.beginPath(); ctx.arc((k * 89) % W, (k * 53 + t * 6) % H, (k % 3) * 0.6 + 0.6, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();

    if (g.mag) { const y = g.mag.y + Math.sin(t * 4) * 3; ctx.fillStyle = 'rgba(90,216,208,.25)'; ctx.beginPath(); ctx.arc(g.mag.x, y, 18 + Math.sin(t * 6) * 2, 0, 7); ctx.fill(); icon(ctx, 'magnet', g.mag.x, y + 2, 11); }
    for (const s of g.s) { const sc = Math.min(1, s.t * 4), r = (s.v > 1 ? 13 : 9) * sc, tw = 0.85 + Math.sin(t * 6 + s.x) * 0.15; ctx.fillStyle = s.v > 1 ? 'rgba(255,154,213,.25)' : 'rgba(242,193,78,.22)'; ctx.beginPath(); ctx.arc(s.x, s.y, r * 1.7 * tw, 0, 7); ctx.fill(); if (s.v > 1) { ctx.strokeStyle = 'rgba(255,154,213,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - 18, s.y - 12); ctx.stroke(); } icon(ctx, 'star', s.x, s.y, r, { c: s.v > 1 ? '#ff9ad5' : '#f5c542', line: 'rgba(255,255,255,.6)' }); }
    g.p.forEach((p, i) => { if (p.mag > 0) { ctx.strokeStyle = 'rgba(90,216,208,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 40 + Math.sin(t * 8) * 4, 0, 7); ctx.stroke(); } ctx.globalAlpha = p.inv > 0 ? 0.5 + Math.sin(t * 30) * 0.3 : 1; bong(ctx, p.x, p.y, R, { c: i ? '#ffd6e0' : '#e3dcff', sq: p.dash > 0 ? 0.12 : 0 }); ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(p.x, p.y + (i ? -R - 12 : R + 12)); if (i) ctx.rotate(Math.PI); ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(p.n + '/' + GOAL, 6, 0); icon(ctx, 'star', -ctx.measureText(p.n + '/' + GOAL).width / 2, -1, 6); ctx.restore(); });
  }
});
