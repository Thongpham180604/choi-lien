// Sumo Bông – hai cục bông đẩy nhau trên sàn đấu tròn. Ai bị đẩy ra ngoài thua hiệp. Chạm nhanh để lao (có thời gian hồi).
import { duel, Hub, T } from './duel.js';
import { baked, vignette } from './kit.js';
// Võ đài dựng sẵn: sàn gỗ ván, bục đất nện nổi khối, vòng dây rơm, đèn lồng giấy hai bên
const ARENA = baked(360, 600, (c, W, H) => { const CX = 180, CY = 300, AR = 150;
  const fg = c.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, '#caa06e'); fg.addColorStop(1, '#a87c4e'); c.fillStyle = fg; c.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 45) { c.fillStyle = (x / 45) % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; c.fillRect(x, 0, 45, H); c.fillStyle = 'rgba(80,50,20,.25)'; c.fillRect(x, 0, 1.5, H); for (let y = (x * 7) % 160; y < H; y += 160) c.fillRect(x, y, 45, 1.5); }
  for (const [lx, ly] of [[34, 70], [W - 34, 70], [34, H - 70], [W - 34, H - 70]]) { const gl = c.createRadialGradient(lx, ly, 2, lx, ly, 70); gl.addColorStop(0, 'rgba(255,200,120,.55)'); gl.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = gl; c.fillRect(lx - 70, ly - 70, 140, 140); c.fillStyle = '#e8536f'; c.beginPath(); c.ellipse(lx, ly, 13, 17, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,230,190,.6)'; c.beginPath(); c.ellipse(lx - 3, ly - 3, 5, 9, 0, 0, 7); c.fill(); c.fillStyle = '#352d5c'; c.fillRect(lx - 7, ly - 20, 14, 4); c.fillRect(lx - 7, ly + 16, 14, 4); }
  c.fillStyle = 'rgba(40,20,0,.28)'; c.beginPath(); c.ellipse(CX + 6, CY + 16, AR + 30, AR + 26, 0, 0, 7); c.fill();
  c.fillStyle = '#9a7048'; c.beginPath(); c.arc(CX, CY + 8, AR + 24, 0, 7); c.fill();
  const tg = c.createRadialGradient(CX - 40, CY - 50, 10, CX, CY, AR + 22); tg.addColorStop(0, '#f2dcb4'); tg.addColorStop(1, '#d6b688'); c.fillStyle = tg; c.beginPath(); c.arc(CX, CY, AR + 22, 0, 7); c.fill();
  c.globalAlpha = 0.08; c.fillStyle = '#5a3a1a'; for (let i = 0; i < 500; i++) { const a = i * 2.39996, r = Math.sqrt(i / 500) * (AR + 18); c.fillRect(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 1.5, 1.5); } c.globalAlpha = 1;
  for (let k = 0; k < 64; k++) { const a = k / 64 * 6.283, x = CX + Math.cos(a) * (AR + 4), y = CY + Math.sin(a) * (AR + 4); c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.fillStyle = k % 2 ? '#e8cf8a' : '#d8bb72'; c.beginPath(); c.roundRect(-8, -5, 16, 10, 4); c.fill(); c.restore(); }
  c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(CX - 30, CY - 18); c.lineTo(CX - 30, CY + 18); c.moveTo(CX + 30, CY - 18); c.lineTo(CX + 30, CY + 18); c.stroke();
  vignette(c, W, H, 0.35, '40,20,0'); });
const W = 360, H = 600, CX = 180, CY = 300, AR = 150, R = 26;
function blob(ctx, x, y, r, c, look, sq) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(2, r * 0.85, r, r * 0.35, 0, 0, 7); ctx.fill();
  ctx.scale(1 + sq, 1 - sq); const gb = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); gb.addColorStop(0, '#ffffff'); gb.addColorStop(0.7, '#f4f0fa'); gb.addColorStop(1, '#d9d2ea'); ctx.fillStyle = gb; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, r * 0.62, r * 0.78, r * 0.2, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-r * 0.42, -r * 0.5, r * 0.16, r * 0.1, -0.6, 0, 7); ctx.fill();
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.95, r * 0.6, r * 0.25, 0, 0, 7); ctx.fill(); // băng đô
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(-r * 0.3 + look[0] * 4, -r * 0.05 + look[1] * 4, r * 0.12, 0, 7); ctx.arc(r * 0.3 + look[0] * 4, -r * 0.05 + look[1] * 4, r * 0.12, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(-r * 0.6, r * 0.3, r * 0.14, 0, 7); ctx.arc(r * 0.6, r * 0.3, r * 0.14, 0, 7); ctx.fill(); ctx.restore();
}
// [w20] phần sàn gỗ thừa quanh sân khi khung rộng/cao hơn (vẽ sẵn theo cỡ khung, mỗi khung chỉ một drawImage)
let BD = null;
function backdrop(ctx, w, h) { const s = ctx.getTransform().a || 1; if (!BD || BD.w !== w || BD.h !== h || BD.s !== s) { const c = document.createElement('canvas'); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); const x = c.getContext('2d'); x.scale(s, s);
    const fg = x.createLinearGradient(0, 0, 0, h); fg.addColorStop(0, '#b98d5c'); fg.addColorStop(1, '#94693f'); x.fillStyle = fg; x.fillRect(0, 0, w, h);
    for (let X = ((w - 360) / 2) % 45 - 45; X < w; X += 45) { x.fillStyle = Math.round(X / 45) % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.05)'; x.fillRect(X, 0, 45, h); x.fillStyle = 'rgba(70,40,15,.25)'; x.fillRect(X, 0, 1.5, h); }
    const v = x.createRadialGradient(w / 2, h / 2, 200, w / 2, h / 2, Math.hypot(w, h) / 2); v.addColorStop(0, 'rgba(30,15,5,0)'); v.addColorStop(1, 'rgba(30,15,5,.35)'); x.fillStyle = v; x.fillRect(0, 0, w, h); BD = { c, w, h, s }; }
  ctx.drawImage(BD.c, 0, 0, w, h); }
duel({
  fluid: { minH: 430, maxW: 900, maxH: 820 }, center: true, backdrop,
  W, H, aiSlow: true, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Kéo để di chuyển, chạm nhanh để lao · P1 W A S D + Space · P2 mũi tên + Enter', 'Drag to move, tap to dash · P1 WASD + Space · P2 arrows + Enter') : T('Kéo để di chuyển, chạm nhanh để lao', 'Drag to move, tap to dash')),
  init: () => ({ b: [], shrink: 0, t: 0 }),
  round(g) { g.t = 0; g.shrink = 0; g.b = [{ x: CX, y: CY + 70, vx: 0, vy: 0, cd: 0, dash: 0, fx: 0, fy: -1 }, { x: CX, y: CY - 70, vx: 0, vy: 0, cd: 0, dash: 0, fx: 0, fy: 1 }]; },
  update(dt, g, ctl, api) {
    g.t += dt; if (g.t > 15) g.shrink = Math.min(70, (g.t - 15) * 4);
    g.b.forEach((b, i) => { const c = ctl[i], m = Math.hypot(c.x, c.y); if (m > 0.1) { b.fx = c.x / m; b.fy = c.y / m; }
      b.vx += c.x * 900 * dt; b.vy += c.y * 900 * dt; b.cd -= dt; b.dash -= dt;
      if (c.a && b.cd <= 0) { b.vx += b.fx * 520; b.vy += b.fy * 520; b.cd = 1.1; b.dash = 0.25; api.sound.tone(240, 0.1, 'sawtooth', 0.08); api.P.burst(b.x - b.fx * R, b.y - b.fy * R, '#fff', 6, 80, 0); }
      const k = Math.exp(-3.2 * dt); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; });
    const [a, b] = g.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d < 2 * R && d > 0) { const nx = dx / d, ny = dy / d, ov = 2 * R - d; a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv < 0) { const j = -1.6 * rv / 2, ka = a.dash > 0 ? 0.6 : 1, kb = b.dash > 0 ? 0.6 : 1; a.vx -= j * nx * ka; a.vy -= j * ny * ka; b.vx += j * nx * kb; b.vy += j * ny * kb; if (-rv > 250) { api.sound.tone(160, 0.08, 'square', 0.1); api.P.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#f2c14e', 8, 120, 0); api.P.ring((a.x + b.x) / 2, (a.y + b.y) / 2, 'rgba(255,255,255,.9)', 30 + Math.min(40, -rv / 20), 0.35); api.P.spark((a.x + b.x) / 2, (a.y + b.y) / 2, '#fff3c0', 6, 220); Hub.vibrate && Hub.vibrate(20); } } }
    const rr = AR - g.shrink;
    const out = g.b.map((q) => Math.hypot(q.x - CX, q.y - CY) > rr + R * 0.2);
    if (out[0] && out[1]) return api.tie(); if (out[0]) return api.point(1, T('Ra ngoài!', 'Pushed out!')); if (out[1]) { if (api.cpu() && g.t < 5) Hub.unlock('quick'); return api.point(0, T('Ra ngoài!', 'Pushed out!')); }
  },
  ai(g, dt, L = 5) { const me = g.b[1], op = g.b[0], dc = Math.hypot(me.x - CX, me.y - CY), rr = AR - g.shrink; let tx = op.x, ty = op.y;
    if (dc > rr * 0.7) { tx = CX + (op.x - CX) * 0.3; ty = CY + (op.y - CY) * 0.3; }
    else { const ox = op.x - CX, oy = op.y - CY, od = Math.hypot(ox, oy) || 1; tx = op.x - ox / od * 20; ty = op.y - oy / od * 20; }
    const dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy) || 1, near = Math.hypot(op.x - me.x, op.y - me.y) < 110 && dc < rr * 0.75;
    const sp = 0.7 + 0.03 * L; return { x: dx / d * sp, y: dy / d * sp, a: near && Math.random() < 0.025 + 0.01 * L };
  },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    ARENA(ctx); const rr = AR - g.shrink;
    if (g.shrink > 0) { ctx.fillStyle = 'rgba(120,30,40,.28)'; ctx.beginPath(); ctx.arc(CX, CY, AR + 2, 0, 7); ctx.arc(CX, CY, rr, 0, 7, true); ctx.fill('evenodd'); }
    const pul = g.shrink > 0 ? 0.5 + 0.5 * Math.sin(t * 8) : 0; ctx.strokeStyle = 'rgba(200,74,90,' + (0.7 + pul * 0.3).toFixed(2) + ')'; ctx.lineWidth = 4 + pul * 2; ctx.beginPath(); ctx.arc(CX, CY, rr, 0, 7); ctx.stroke();
    g.b.forEach((b, i) => { if (b.dash > 0) { const c = i ? '232,83,111' : '123,104,200'; for (let k = 1; k <= 4; k++) { ctx.fillStyle = 'rgba(' + c + ',' + (0.16 * (5 - k) / 4 * (b.dash / 0.25)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(b.x - b.vx * 0.012 * k, b.y - b.vy * 0.012 * k, R * (1 - k * 0.08), 0, 7); ctx.fill(); } }
      const dc = Math.hypot(b.x - CX, b.y - CY); if (dc > rr - R * 1.2) { ctx.strokeStyle = 'rgba(232,83,111,' + (0.4 + 0.4 * Math.sin(t * 14)).toFixed(2) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, R + 10, 0, 7); ctx.stroke(); } });
    g.b.forEach((b, i) => { const sp = Math.hypot(b.vx, b.vy), sq = Math.min(0.15, sp / 3000); blob(ctx, b.x, b.y, R, i ? '#e8536f' : '#7b68c8', [b.fx, b.fy], sq);
      if (b.cd > 0) { ctx.strokeStyle = 'rgba(53,45,92,.3)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, R + 7, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - b.cd / 1.1)); ctx.stroke(); } });
    if (g.shrink > 0) { ctx.font = '900 13px "Be Vietnam Pro",system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.strokeText(T('Sàn đang thu nhỏ!', 'The ring is shrinking!'), CX, CY + AR + 50); ctx.fillStyle = '#b2303f'; ctx.fillText(T('Sàn đang thu nhỏ!', 'The ring is shrinking!'), CX, CY + AR + 50); }
  }
});
