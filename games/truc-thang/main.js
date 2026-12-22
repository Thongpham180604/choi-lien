// Trực Thăng Hang Động – giữ để bay lên, thả để hạ xuống. Luồn lách qua hang đá hẹp dần và các khối đá chắn đường.
import { arcade, Hub, T, text, rand, clamp, star } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let BG = null, ROCK = null; // chuyển sắc dựng một lần
function relay() { BG = null; } // [w20] sân co giãn
let W = 360, H = 600; const SEG = 12;
function addSeg(g) { const k = g.k || 1, d = g.dist * k, gap = Math.max(k > 1.5 ? 140 : k > 1.2 ? 155 : 170, 330 - d / 60) * (g.wideK || 1) * (k < 1 ? 1.15 : 1), last = g.cave[g.cave.length - 1], mid = clamp(last.mid + rand(-26, 26) * (1 + d / 4000), gap / 2 + 20, H - gap / 2 - 20);
  g.cave.push({ x: last.x + SEG, mid, gap }); if (Math.random() < Math.min(0.05 * k, 0.015 + d / 80000) && g.cave.length > 4 && !g.blk.some((b) => last.x - b.x < 160)) g.blk.push({ x: last.x + SEG, y: mid + rand(-gap / 2 + 40, gap / 2 - 90), h: rand(50, 80) }); }
function caveAt(g, x) { for (let i = 1; i < g.cave.length; i++) if (g.cave[i].x >= x) { const a = g.cave[i - 1], b = g.cave[i], t = (x - a.x) / SEG; return { mid: a.mid + (b.mid - a.mid) * t, gap: a.gap + (b.gap - a.gap) * t }; } return g.cave[g.cave.length - 1]; }
arcade({
  modes: DIFF, defMode: 'default',
  W, H, fluid: { minH: 440, maxW: 1000, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); }, startOnTap: false, live: (g) => Math.floor(g.dist / 10), fmt: (v) => v + ' m',
  perks: [['shield', '🛡️', 'Khiên', 'Shield', 'Đâm 1 lần không sao', 'Survive one crash', 2, 150], ['wide', '↕️', 'Hang rộng', 'Wide cave', 'Hang rộng hơn 6%', 'Caves 6% wider', 3, 70]],
  coins: (score) => score / 15,
  sub: () => T('Giữ chạm (hoặc Space) để bay lên', 'Hold (or Space) to climb'),
  init(mode, api) { const g = { k: DK[mode] || 1, dk: mode, shield: api.perk('shield'), wideK: 1 + api.perk('wide') * 0.06, inv: 0, y: H / 2, vy: 0, hold: false, cave: [], blk: [], dist: 0, sp: 150, trail: [], coins: [], got: 0 }; for (let x = -SEG; x <= W + SEG * 2; x += SEG) g.cave.push({ x, mid: H / 2, gap: 340 }); return g; },
  update(dt, g, api) {
    g.sp = (150 + Math.min(170, g.dist / 40)) * (0.85 + 0.15 * g.k) + (g.k > 1.2 ? Math.min(90, g.dist / 120) : 0); const dx = g.sp * dt; g.dist += dx;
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
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#1f1838'); BG.addColorStop(0.5, '#33275a'); BG.addColorStop(1, '#241b42'); ROCK = ctx.createLinearGradient(0, 0, 0, H); ROCK.addColorStop(0, '#4a3670'); ROCK.addColorStop(0.5, '#6d519a'); ROCK.addColorStop(1, '#4a3670'); }
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    // lớp xa: tinh thể phát sáng trôi chậm (thị sai)
    for (let k = 0; k < 9; k++) { const x = ((k * 97 - g.dist * 0.25) % (W + 60) + W + 60) % (W + 60) - 30, y = 60 + (k * 173) % (H - 120), r = 3 + (k % 3) * 2, a = 0.25 + 0.15 * Math.sin(api.t * 2 + k);
      ctx.fillStyle = 'rgba(122,214,255,' + a.toFixed(3) + ')'; ctx.beginPath(); ctx.moveTo(x, y - r * 2); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 2); ctx.lineTo(x - r, y); ctx.fill(); }
    // vách hang: khối đá chuyển sắc + viền sáng + lớp bóng trong
    ctx.fillStyle = ROCK; ctx.beginPath(); ctx.moveTo(-SEG, 0); for (const c of g.cave) ctx.lineTo(c.x, c.mid - c.gap / 2); ctx.lineTo(W + SEG, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-SEG, H); for (const c of g.cave) ctx.lineTo(c.x, c.mid + c.gap / 2); ctx.lineTo(W + SEG, H); ctx.fill();
    ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(20,12,40,.45)'; ctx.lineWidth = 9; ctx.beginPath(); g.cave.forEach((c, i) => ctx[i ? 'lineTo' : 'moveTo'](c.x, c.mid - c.gap / 2 - 5)); ctx.stroke(); ctx.beginPath(); g.cave.forEach((c, i) => ctx[i ? 'lineTo' : 'moveTo'](c.x, c.mid + c.gap / 2 + 5)); ctx.stroke();
    ctx.strokeStyle = '#c3a6ef'; ctx.lineWidth = 3; ctx.beginPath(); g.cave.forEach((c, i) => ctx[i ? 'lineTo' : 'moveTo'](c.x, c.mid - c.gap / 2)); ctx.stroke(); ctx.beginPath(); g.cave.forEach((c, i) => ctx[i ? 'lineTo' : 'moveTo'](c.x, c.mid + c.gap / 2)); ctx.stroke();
    // nhũ đá nhỏ treo trên trần
    ctx.fillStyle = '#5a4282'; for (let k = 2; k < g.cave.length; k += 3) { const c = g.cave[k], h = 6 + ((k * 7 + Math.floor(g.dist / SEG)) % 5) * 3, y = c.mid - c.gap / 2; ctx.beginPath(); ctx.moveTo(c.x - 4, y - 1); ctx.lineTo(c.x, y + h * 0.6); ctx.lineTo(c.x + 4, y - 1); ctx.fill(); }
    for (const b of g.blk) { ctx.fillStyle = 'rgba(10,6,24,.35)'; ctx.beginPath(); ctx.roundRect(b.x + 3, b.y + 4, 22, b.h, 6); ctx.fill(); ctx.fillStyle = '#9b7cc4'; ctx.beginPath(); ctx.roundRect(b.x, b.y, 22, b.h, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(b.x + 4, b.y + 4, 4, b.h - 8); ctx.fillStyle = 'rgba(40,24,70,.3)'; ctx.fillRect(b.x + 14, b.y + 4, 4, b.h - 8); }
    for (const c of g.coins) { const s = 1 + Math.sin(api.t * 6 + c.y) * 0.12; ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.beginPath(); ctx.arc(c.x, c.y, 15, 0, 7); ctx.fill(); star(ctx, c.x, c.y, 10 * s, '#f2c14e', '#b8860b'); }
    // vệt khói phía sau
    for (let i = 0; i < g.trail.length; i += 2) { const p = g.trail[i], a = i / g.trail.length; ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.22).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(p.x - 22, p.y + 2, 2 + (1 - a) * 6, 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(90, g.y); ctx.rotate(clamp(g.vy / 900, -0.35, 0.35));
    if (g.inv > 0 && Math.floor(api.t * 12) % 2) ctx.globalAlpha = 0.45;
    const beam = ctx.createLinearGradient(18, 0, 120, 0); beam.addColorStop(0, 'rgba(255,240,170,.35)'); beam.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(16, 2); ctx.lineTo(120, -22); ctx.lineTo(120, 30); ctx.fill();
    ctx.fillStyle = '#d99a1e'; ctx.beginPath(); ctx.ellipse(1, 2, 18, 11, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(0, 0, 18, 10.5, 0, 0, 7); ctx.fill(); ctx.fillRect(-31, -3, 17, 5); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(-31, -1, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.ellipse(7, -2, 7.5, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(9, -4, 3, 2, -0.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -15); ctx.stroke(); ctx.fillStyle = 'rgba(220,220,255,.28)'; ctx.beginPath(); ctx.ellipse(0, -15, 24, 2.6, 0, 0, 7); ctx.fill(); const bl = Math.cos(api.t * 40) * 22; ctx.beginPath(); ctx.moveTo(-bl, -15); ctx.lineTo(bl, -15); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(10, 12); ctx.moveTo(-4, 9); ctx.lineTo(-4, 12); ctx.moveTo(6, 9); ctx.lineTo(6, 12); ctx.stroke();
    if (g.shield > 0) { ctx.strokeStyle = 'rgba(90,216,208,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.stroke(); }
    ctx.restore();
    text(ctx, Math.floor(g.dist / 10) + ' m', W / 2, 40, 26, '#fff', 'center', 900);
  }
});
