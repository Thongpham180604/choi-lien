// Súng Nước – mỗi người giữ nửa sân, nấp sau thùng gỗ. Đứng yên (hoặc giữ phím) để xịt nước về phía đối thủ, bình cạn thì phải chờ nạp. Nhặt bóng nước rồi chạm để ném qua đầu thùng. Ướt sũng 100% là thua hiệp.
import { duel, Hub, T } from './duel.js';
import { baked, vignette } from './kit.js';
// Bãi cỏ sân sau dựng sẵn: sọc cắt cỏ, ngọn cỏ, vũng nước phản chiếu trời, vạch giữa sân
const LAWN = baked(360, 600, (c, W, H) => { for (let y = 0, k = 0; y < H; y += 30, k++) { const g = c.createLinearGradient(0, y, 0, y + 30); g.addColorStop(0, k % 2 ? '#a9df9f' : '#9bd695'); g.addColorStop(1, k % 2 ? '#a0d896' : '#92cf8c'); c.fillStyle = g; c.fillRect(0, y, W, 30); }
  c.strokeStyle = 'rgba(60,120,60,.35)'; c.lineWidth = 1.2; c.lineCap = 'round'; for (let k = 0; k < 220; k++) { const x = (k * 7919) % W, y = (k * 104729) % H; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1.5, y - 5); c.moveTo(x + 2, y); c.lineTo(x + 3, y - 4); c.stroke(); }
  for (let k = 0; k < 6; k++) { const x = (k * 71 + 30) % W, y = (k * 113 + 80) % H, g = c.createLinearGradient(0, y - 9, 0, y + 9); g.addColorStop(0, 'rgba(200,235,255,.55)'); g.addColorStop(1, 'rgba(95,184,232,.45)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 22, 9, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x - 4, y - 2, 10, 3, 0, 3.4, 5.6); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(0, H / 2 - 2, W, 4); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, H / 2 + 2, W, 2); vignette(c, W, H, 0.2, '20,60,30'); });
const W = 360, H = 600, PR = 16, COL = ['#7b68c8', '#e8536f'];
function crates() { const L = []; const n = 3; for (let k = 0; k < n; k++) { const x = 50 + Math.random() * 260, y = H / 2 + 70 + Math.random() * 150; L.push({ x, y, w: 46, h: 30 }); L.push({ x: W - x, y: H - y, w: 46, h: 30 }); } return L; }
const hitBox = (b, x, y, r) => x > b.x - b.w / 2 - r && x < b.x + b.w / 2 + r && y > b.y - b.h / 2 - r && y < b.y + b.h / 2 + r;
duel({
  W, H, split: 'tb', rounds: 5,
  hint: (m) => (m === 'duo' ? T('Kéo để chạy · nhấn giữ yên một chỗ để xịt · chạm để ném bóng nước · P1 W A S D, giữ Space · P2 mũi tên, giữ Enter', 'Drag to run · press and hold still to spray · tap to throw a water balloon · P1 W A S D, hold Space · P2 arrows, hold Enter') : T('Giữ yên để xịt, kéo để chạy nấp · bóng nước bay qua thùng!', 'Hold still to spray, drag to take cover · balloons fly over crates!')),
  init: () => ({ p: [], d: [], box: [], bal: [] }),
  round(g) { g.box = crates(); g.p = [{ x: W / 2, y: H - 60, wet: 0, tank: 100, cd: 0, has: 0, spray: false }, { x: W / 2, y: 60, wet: 0, tank: 100, cd: 0, has: 0, spray: false }]; g.d = []; g.bal = []; g.pick = null; g.pt = 3; },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.pt -= dt; if (!g.pick && g.pt <= 0) { const side = Math.random() < 0.5 ? 0 : 1; g.pick = { x: 40 + Math.random() * 280, y: side ? 50 + Math.random() * 180 : H - 50 - Math.random() * 180 }; }
    g.p.forEach((p, i) => { const c = ctl[i], lo = i ? 20 : H / 2 + 20, hi = i ? H / 2 - 20 : H - 20; p.cd -= dt;
      const ox = p.x, oy = p.y, mv = Math.hypot(c.x, c.y) > 0.25; p.x = Math.max(PR, Math.min(W - PR, p.x + c.x * 190 * dt)); p.y = Math.max(lo, Math.min(hi, p.y + c.y * 190 * dt));
      for (const b of g.box) if (hitBox(b, p.x, p.y, PR)) { p.x = ox; p.y = oy; break; }
      p.spray = c.hold && (!mv || (c.pos == null)) && p.tank > 0 && !c.a;
      if (p.spray) { p.tank -= 38 * dt; p.st = (p.st || 0) - dt; if (p.st <= 0) { p.st = 0.05; const e = g.p[1 - i], a = Math.atan2(e.y - p.y, e.x - p.x) + (Math.random() - 0.5) * 0.12; g.d.push({ x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, o: i, l: 1.1 }); } }
      else p.tank = Math.min(100, p.tank + 26 * dt);
      if (g.pick && Math.hypot(g.pick.x - p.x, g.pick.y - p.y) < 26 && !p.has) { p.has = 1; g.pick = null; g.pt = 5 + Math.random() * 3; api.sound.tone(900, 0.06, 'sine', 0.06); }
      if (c.a && p.has && p.cd <= 0) { const e = g.p[1 - i]; p.has = 0; p.cd = 0.6; g.bal.push({ x0: p.x, y0: p.y, x1: e.x + (Math.random() - 0.5) * 30, y1: e.y + (Math.random() - 0.5) * 30, t: 0, o: i }); api.sound.tone(500, 0.08, 'triangle', 0.06); } });
    g.d = g.d.filter((d) => { d.l -= dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.l <= 0 || d.x < 0 || d.x > W || d.y < 0 || d.y > H) return false; for (const b of g.box) if (hitBox(b, d.x, d.y, 2)) { if (Math.random() < 0.3) api.P.burst(d.x, d.y, '#8fd0f0', 2, 60, 0); return false; }
      const e = g.p[1 - d.o]; if (Math.hypot(e.x - d.x, e.y - d.y) < PR + 3) { e.wet += 2.2; if (Math.random() < 0.4) api.P.burst(d.x, d.y, '#8fd0f0', 3, 80, 0); return false; } return true; });
    g.bal = g.bal.filter((b) => { b.t += dt / 0.7; if (b.t < 1) return true; api.P.burst(b.x1, b.y1, '#5fb8e8', 22, 180, 0); api.P.ring(b.x1, b.y1, 'rgba(160,220,255,.9)', 46, 0.4); api.P.spark(b.x1, b.y1, '#e6f6ff', 10, 220); api.sound.tone(220, 0.1, 'sine', 0.08); g.p.forEach((p, j) => { if (j !== b.o && Math.hypot(p.x - b.x1, p.y - b.y1) < 44) { p.wet += 28; if (api.cpu() && b.o === 0) Hub.unlock('balloon'); } }); return false; });
    for (let i = 0; i < 2; i++) if (g.p[i].wet >= 100) { if (api.cpu() && i === 1 && g.p[0].wet < 20) Hub.unlock('dry'); return api.point(1 - i, T('Ướt sũng!', 'Soaked!')); }
  },
  ai(g) { const me = g.p[1], op = g.p[0]; if (!me) return null; const lv = g.lv || 1;
    if (g.pick && g.pick.y < H / 2 && !me.has) { const dx = g.pick.x - me.x, dy = g.pick.y - me.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d, a: false, hold: false }; }
    if (me.has && Math.random() < 0.05 + lv * 0.02) return { x: 0, y: 0, a: true, hold: false };
    // có tầm bắn trực tiếp không?
    let clear = true; for (const b of g.box) { for (let k = 1; k < 10; k++) { const x = me.x + (op.x - me.x) * k / 10, y = me.y + (op.y - me.y) * k / 10; if (hitBox(b, x, y, 2)) { clear = false; break; } } if (!clear) break; }
    if (me.tank < 15 + (10 - lv) * 3) { // tìm chỗ nấp
      const cov = g.box.filter((b) => b.y < H / 2).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0]; if (cov) { const tx = cov.x, ty = cov.y - 30, dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy); if (d > 6) return { x: dx / d, y: dy / d, hold: false }; } return { x: 0, y: 0, hold: false }; }
    if (clear) return { x: 0, y: 0, hold: Math.random() < 0.6 + lv * 0.04 };
    // bị chắn: tìm vị trí ngang gần nhất có tầm bắn thẳng tới đối thủ rồi chạy tới đó
    const see = (x) => !g.box.some((bx) => { for (let k = 1; k < 10; k++) if (hitBox(bx, x + (op.x - x) * k / 10, me.y + (op.y - me.y) * k / 10, 3)) return true; return false; }) && !g.box.some((bx) => hitBox(bx, x, me.y, PR));
    let best = null; for (let x = PR; x <= W - PR; x += 12) if (see(x) && (best == null || Math.abs(x - me.x) < Math.abs(best - me.x))) best = x;
    const tx = best == null ? (me.x < W / 2 ? W - 60 : 60) : best, dx = tx - me.x; return { x: Math.abs(dx) < 4 ? 0 : Math.sign(dx), y: Math.sin(performance.now() / 500) * 0.3, hold: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    LAWN(ctx);
    if (g.pick) { const s = 1 + Math.sin(t * 6) * 0.1; ctx.fillStyle = '#5fb8e8'; ctx.beginPath(); ctx.ellipse(g.pick.x, g.pick.y, 10 * s, 12 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(g.pick.x - 3, g.pick.y - 4, 3, 0, 7); ctx.fill(); }
    g.box.forEach((b) => { const x = b.x - b.w / 2, y = b.y - b.h / 2; ctx.fillStyle = 'rgba(30,60,20,.28)'; ctx.beginPath(); ctx.roundRect(x + 4, y + 6, b.w, b.h, 4); ctx.fill();
      ctx.fillStyle = '#8a6440'; ctx.beginPath(); ctx.roundRect(x, y + 4, b.w, b.h, 4); ctx.fill(); ctx.fillStyle = '#c99a66'; ctx.beginPath(); ctx.roundRect(x, y, b.w, b.h, 4); ctx.fill();
      ctx.fillStyle = 'rgba(120,80,40,.35)'; for (let k = 1; k < 3; k++) ctx.fillRect(x + 3, y + k * b.h / 3, b.w - 6, 1.2); ctx.strokeStyle = '#7a5434'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, b.w - 3, b.h - 3); ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + b.w - 4, y + b.h - 4); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x + 3, y + 2, b.w - 6, 1.5); ctx.fillStyle = '#d8d0c0'; for (const [ax, ay] of [[x + 4, y + 4], [x + b.w - 4, y + 4], [x + 4, y + b.h - 4], [x + b.w - 4, y + b.h - 4]]) { ctx.beginPath(); ctx.arc(ax, ay, 1.4, 0, 7); ctx.fill(); } });
    g.d.forEach((d) => { ctx.fillStyle = 'rgba(111,195,239,.35)'; ctx.beginPath(); ctx.arc(d.x, d.y, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#4fb0e6'; ctx.beginPath(); ctx.arc(d.x, d.y, 3, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(d.x - 1, d.y - 1, 1, 0, 7); ctx.fill(); });
    g.p.forEach((p, i) => { if (!p) return; const e = g.p[1 - i], a = Math.atan2(e.y - p.y, e.x - p.x);
      ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 12, 16, 5, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.roundRect(6, -5, 22, 10, 4); ctx.fill(); ctx.fillStyle = COL[i]; ctx.fillRect(22, -3, 8, 6); ctx.restore();
      { const bg = ctx.createRadialGradient(p.x - 5, p.y - 5, 2, p.x, p.y, PR); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#e2dcef'); ctx.fillStyle = bg; } ctx.beginPath(); ctx.arc(p.x, p.y, PR, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(95,184,232,' + Math.min(0.8, p.wet / 110) + ')'; ctx.beginPath(); ctx.arc(p.x, p.y, PR, Math.PI / 2 - Math.PI * p.wet / 100, Math.PI / 2 + Math.PI * p.wet / 100); ctx.fill();
      ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.arc(p.x, p.y - 6, PR - 2, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(p.x - 5, p.y + 1, 2, 0, 7); ctx.arc(p.x + 5, p.y + 1, 2, 0, 7); ctx.fill();
      if (p.has) { ctx.fillStyle = '#5fb8e8'; ctx.beginPath(); ctx.arc(p.x + 16, p.y - 14, 6, 0, 7); ctx.fill(); }
      ctx.save(); if (i) { ctx.translate(W, H); ctx.rotate(Math.PI); } const bx = 14, by = H - 22; ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.roundRect(bx, by, 120, 9, 4); ctx.fill(); ctx.fillStyle = '#6fc3ef'; ctx.beginPath(); ctx.roundRect(bx, by, 120 * p.tank / 100, 9, 4); ctx.fill();
      ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.roundRect(W - 134, by, 120, 9, 4); ctx.fill(); ctx.fillStyle = '#2f7fc4'; ctx.beginPath(); ctx.roundRect(W - 134, by, 120 * Math.min(1, p.wet / 100), 9, 4); ctx.fill();
      ctx.font = '800 10px system-ui'; ctx.fillStyle = '#24543a'; ctx.textAlign = 'left'; ctx.fillText(T('Bình nước', 'Tank') + (p.tank < 15 ? T(' – sắp cạn!', ' – low!') : ''), bx, by - 3); ctx.textAlign = 'right'; ctx.fillText(T('Độ ướt ', 'Wet ') + Math.min(100, Math.round(p.wet)) + '%', W - 14, by - 3); ctx.restore(); });
    g.bal.forEach((b) => { const x = b.x0 + (b.x1 - b.x0) * b.t, y = b.y0 + (b.y1 - b.y0) * b.t, h = Math.sin(b.t * Math.PI) * 60, r = 8 + h * 0.06; ctx.strokeStyle = 'rgba(232,83,111,.5)'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(b.x1, b.y1, 44, 0, 7); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.ellipse(x, y, 8, 3, 0, 0, 7); ctx.fill();
      const bg = ctx.createRadialGradient(x - r * 0.35, y - h - r * 0.35, 1, x, y - h, r); bg.addColorStop(0, '#d8f1ff'); bg.addColorStop(1, '#2f8fd0'); ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(x, y - h, r, r * 1.1, Math.sin(b.t * 20) * 0.2, 0, 7); ctx.fill(); ctx.fillStyle = '#2f7fc4'; ctx.beginPath(); ctx.arc(x, y - h + r * 1.1, 2, 0, 7); ctx.fill(); });
  }
});
