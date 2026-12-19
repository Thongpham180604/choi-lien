// Trực Thăng Hang Động – giữ để bay lên, thả để hạ xuống. Luồn lách qua hang đá hẹp dần và các khối đá chắn đường.
import { arcade, Hub, T, text, rand, clamp } from './arcade.js';
const W = 360, H = 600, SEG = 12;
function addSeg(g) { const d = g.dist, gap = Math.max(170, 330 - d / 60) * (g.wideK || 1), last = g.cave[g.cave.length - 1], mid = clamp(last.mid + rand(-26, 26) * (1 + d / 4000), gap / 2 + 20, H - gap / 2 - 20);
  g.cave.push({ x: last.x + SEG, mid, gap }); if (Math.random() < Math.min(0.05, 0.015 + d / 80000) && g.cave.length > 4 && !g.blk.some((b) => last.x - b.x < 160)) g.blk.push({ x: last.x + SEG, y: mid + rand(-gap / 2 + 40, gap / 2 - 90), h: rand(50, 80) }); }
function caveAt(g, x) { for (let i = 1; i < g.cave.length; i++) if (g.cave[i].x >= x) { const a = g.cave[i - 1], b = g.cave[i], t = (x - a.x) / SEG; return { mid: a.mid + (b.mid - a.mid) * t, gap: a.gap + (b.gap - a.gap) * t }; } return g.cave[g.cave.length - 1]; }
arcade({
  W, H, startOnTap: false, live: (g) => Math.floor(g.dist / 10), fmt: (v) => v + ' m',
  perks: [['shield', '🛡️', 'Khiên', 'Shield', 'Đâm 1 lần không sao', 'Survive one crash', 2, 150], ['wide', '↕️', 'Hang rộng', 'Wide cave', 'Hang rộng hơn 6%', 'Caves 6% wider', 3, 70]],
  coins: (score) => score / 15,
  sub: () => T('Giữ chạm (hoặc Space) để bay lên', 'Hold (or Space) to climb'),
  init(mode, api) { const g = { shield: api.perk('shield'), wideK: 1 + api.perk('wide') * 0.06, inv: 0, y: H / 2, vy: 0, hold: false, cave: [], blk: [], dist: 0, sp: 150, trail: [], coins: [], got: 0 }; for (let x = -SEG; x <= W + SEG * 2; x += SEG) g.cave.push({ x, mid: H / 2, gap: 340 }); return g; },
  update(dt, g, api) {
    g.sp = 150 + Math.min(170, g.dist / 40); const dx = g.sp * dt; g.dist += dx;
    for (const c of g.cave) c.x -= dx; for (const b of g.blk) b.x -= dx; for (const c of g.coins) c.x -= dx;
    while (g.cave[1].x < -SEG) g.cave.shift(); while (g.cave[g.cave.length - 1].x < W + SEG) { addSeg(g); if (Math.random() < 0.03) { const l = g.cave[g.cave.length - 1]; g.coins.push({ x: l.x, y: l.mid + rand(-l.gap / 4, l.gap / 4) }); } }
    g.blk = g.blk.filter((b) => b.x > -40); g.coins = g.coins.filter((c) => c.x > -20 && !c.got);
    const up = g.hold || api.held.has('Space') || api.held.has('ArrowUp'); g.vy += (up ? -900 : 700) * dt; g.vy = clamp(g.vy, -340, 380); g.y += g.vy * dt;
    g.trail.push({ x: 90, y: g.y }); for (const p of g.trail) p.x -= dx; if (g.trail.length > 30) g.trail.shift();
    const cv = caveAt(g, 90), top = cv.mid - cv.gap / 2, bot = cv.mid + cv.gap / 2;
    let dead = g.y - 10 < top || g.y + 10 > bot; for (const b of g.blk) if (Math.abs(b.x + 11 - 90) < 11 + 16 && g.y + 9 > b.y && g.y - 9 < b.y + b.h) dead = true;
    g.inv = Math.max(0, g.inv - dt); if (dead && g.inv > 0) dead = false; if (dead && g.shield > 0) { g.shield--; g.inv = 1.5; dead = false; g.y = cv.mid; g.vy = 0; g.blk = g.blk.filter((b) => Math.abs(b.x - 90) > 60); Hub.sound.play('boom'); api.shake(6); Hub.toast(T('🛡️ Khiên đỡ được!', '🛡️ Shield saved you!')); }
    for (const c of g.coins) if (Math.hypot(c.x - 90, c.y - g.y) < 22) { c.got = true; g.got++; g.dist += 250; api.P.text(c.x, c.y - 10, '+25', '#f2c14e'); Hub.sound.tone(900, 0.06, 'triangle', 0.1); }
    const m = Math.floor(g.dist / 10); if (m >= 500) Hub.unlock('m500'); if (m >= 1500) Hub.unlock('m1500'); if (g.got >= 10) Hub.unlock('coins');
    if (dead) { api.P.burst(90, g.y, '#f29c3c', 30, 200, 200); api.shake(8); Hub.vibrate(80); api.end(m, { title: T('Đâm vào vách đá!', 'Crashed!'), format: (v) => v + ' m', lines: [T('Ngôi sao nhặt được: ', 'Stars: ') + g.got] }); }
  },
  down(x, y, g) { g.hold = true; }, up(x, y, g) { g.hold = false; },
  idle(dt, g, api) { g.y = H / 2 + Math.sin(api.t * 2) * 10; },
  draw(ctx, g, api) {
    const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b2148'); gr.addColorStop(1, '#4a3b70'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7b5c9e'; ctx.beginPath(); ctx.moveTo(-SEG, 0); for (const c of g.cave) ctx.lineTo(c.x, c.mid - c.gap / 2); ctx.lineTo(W + SEG, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-SEG, H); for (const c of g.cave) ctx.lineTo(c.x, c.mid + c.gap / 2); ctx.lineTo(W + SEG, H); ctx.fill();
    ctx.strokeStyle = '#a98bd0'; ctx.lineWidth = 3; ctx.beginPath(); g.cave.forEach((c, i) => ctx[i ? 'lineTo' : 'moveTo'](c.x, c.mid - c.gap / 2)); ctx.stroke(); ctx.beginPath(); g.cave.forEach((c, i) => ctx[i ? 'lineTo' : 'moveTo'](c.x, c.mid + c.gap / 2)); ctx.stroke();
    for (const b of g.blk) { ctx.fillStyle = '#9b7cc4'; ctx.beginPath(); ctx.roundRect(b.x, b.y, 22, b.h, 6); ctx.fill(); }
    for (const c of g.coins) { ctx.fillStyle = '#f2c14e'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', c.x, c.y + 6); }
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 4; ctx.beginPath(); g.trail.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x - 16, p.y)); ctx.stroke();
    ctx.save(); ctx.translate(90, g.y); ctx.rotate(clamp(g.vy / 900, -0.35, 0.35));
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(0, 0, 18, 11, 0, 0, 7); ctx.fill(); ctx.fillRect(-30, -3, 16, 5); ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.ellipse(7, -2, 7, 6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(0, -15); ctx.stroke(); const bl = Math.cos(api.t * 40) * 22; ctx.beginPath(); ctx.moveTo(-bl, -15); ctx.lineTo(bl, -15); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(10, 12); ctx.stroke(); ctx.restore();
    text(ctx, Math.floor(g.dist / 10) + ' m', W / 2, 40, 26, '#fff', 'center', 900);
  }
});
