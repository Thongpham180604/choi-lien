// Quần Vợt Mini – di chuyển để đón bóng, vợt tự đánh khi bóng tới gần. Đánh bằng mép vợt để bóng đi chéo hiểm hóc.
import { duel, Hub, T } from './duel.js';
import { baked, vignette } from './kit.js';
// Sân dựng sẵn một lần: nền cỏ sọc, mặt sân cứng có vân, vạch kẻ sắc nét, bóng đổ của lưới
const COURT = baked(360, 600, (c, W, H) => { const CL = 30, CR = 330;
  const gg = c.createLinearGradient(0, 0, 0, H); gg.addColorStop(0, '#5f9f78'); gg.addColorStop(1, '#4f8a66'); c.fillStyle = gg; c.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 40) { c.fillStyle = (y / 40) % 2 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.04)'; c.fillRect(0, y, W, 40); }
  const cg = c.createLinearGradient(0, 20, 0, H - 20); cg.addColorStop(0, '#4f93cf'); cg.addColorStop(0.5, '#5aa3d8'); cg.addColorStop(1, '#4a8cc8'); c.fillStyle = cg; c.fillRect(CL, 20, CR - CL, H - 40);
  c.globalAlpha = 0.06; c.fillStyle = '#fff'; for (let i = 0; i < 900; i++) { const x = CL + ((i * 7919) % (CR - CL)), y = 20 + ((i * 104729) % (H - 40)); c.fillRect(x, y, 1.2, 1.2); } c.globalAlpha = 1;
  c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 3; c.strokeRect(CL + 1.5, 21.5, CR - CL, H - 40);
  c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'square'; c.strokeRect(CL, 20, CR - CL, H - 40); c.beginPath(); c.moveTo(CL + 30, 20); c.lineTo(CL + 30, H - 20); c.moveTo(CR - 30, 20); c.lineTo(CR - 30, H - 20); c.moveTo(CL + 30, H / 2 - 130); c.lineTo(CR - 30, H / 2 - 130); c.moveTo(CL + 30, H / 2 + 130); c.lineTo(CR - 30, H / 2 + 130); c.moveTo(W / 2, H / 2 - 130); c.lineTo(W / 2, H / 2 + 130); c.moveTo(W / 2, 20); c.lineTo(W / 2, 28); c.moveTo(W / 2, H - 20); c.lineTo(W / 2, H - 28); c.stroke();
  c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(CL - 12, H / 2 + 2, CR - CL + 24, 9);
  c.fillStyle = 'rgba(30,30,40,.55)'; c.fillRect(CL - 12, H / 2 - 9, CR - CL + 24, 10); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.8; c.beginPath(); for (let x = CL - 12; x < CR + 12; x += 4) { c.moveTo(x, H / 2 - 9); c.lineTo(x, H / 2 + 1); } c.moveTo(CL - 12, H / 2 - 4); c.lineTo(CR + 12, H / 2 - 4); c.stroke();
  c.fillStyle = '#fff'; c.fillRect(CL - 12, H / 2 - 11, CR - CL + 24, 3.5); c.fillStyle = '#d8dde8'; for (const x of [CL - 16, CR + 10]) { c.beginPath(); c.roundRect(x, H / 2 - 16, 6, 22, 3); c.fill(); }
  vignette(c, W, H, 0.22); });
const W = 360, H = 600, CL = 30, CR = 330, REACH = 34;
duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  W, H, aiSlow: true, stick: false, split: 'tb', rounds: 5,
  hint: (mode) => (mode === 'duo' ? T('Kéo trên nửa sân của mình để chạy · P1 W A S D · P2 mũi tên', 'Drag on your half to run · P1 WASD · P2 arrows') : T('Kéo hoặc dùng phím để chạy, vợt tự đánh', 'Drag or use keys to run – the racket swings itself')),
  init: () => ({ p: [], b: {}, serve: 0, hits: 0 }),
  round(g) { g.p = [{ x: W / 2, y: H - 60, sw: 0 }, { x: W / 2, y: 60, sw: 0 }]; const s = g.serve; g.b = { x: W / 2, y: s ? 110 : H - 110, vx: (Math.random() - 0.5) * 120, vy: s ? 300 : -300, z: 0, last: s }; g.hits = 0; },
  update(dt, g, ctl, api) {
    g.p.forEach((p, i) => { const c = ctl[i]; if (c.pos) { const dx = c.pos.x - p.x, dy = c.pos.y - p.y, d = Math.hypot(dx, dy), s = Math.min(d, 420 * dt); if (d > 1) { p.x += dx / d * s; p.y += dy / d * s; } } else { p.x += c.x * 300 * dt; p.y += c.y * 300 * dt; } p.x = Math.max(16, Math.min(W - 16, p.x)); p.y = i ? Math.max(24, Math.min(H / 2 - 40, p.y)) : Math.max(H / 2 + 40, Math.min(H - 24, p.y)); p.sw = Math.max(0, p.sw - dt); });
    const b = g.b; b.x += b.vx * dt; b.y += b.vy * dt; const z0 = b.z; b.z = Math.abs(Math.sin((b.y / H) * Math.PI * 2)) * 14; if (z0 > 1 && b.z < z0 && b.z < 1.2) { (g.marks ||= []).push({ x: b.x, y: b.y, a: 1 }); if (g.marks.length > 6) g.marks.shift(); }
    for (const m of g.marks || []) m.a = Math.max(0, m.a - dt * 0.5); b.tr ||= []; b.tr.push([b.x, b.y - b.z]); if (b.tr.length > 6) b.tr.shift();
    if (b.x < CL - 10 || b.x > CR + 10) { b.vx = -b.vx; b.x = Math.max(CL - 10, Math.min(CR + 10, b.x)); api.sound.tone(280, 0.03, 'square', 0.05); }
    for (let i = 0; i < 2; i++) { const p = g.p[i], toward = i ? b.vy < 0 : b.vy > 0; if (!toward) continue; const dx = b.x - p.x, dy = b.y - p.y;
      if (Math.abs(dx) < REACH && Math.abs(dy) < 18) { const off = dx / REACH, sp = Math.min(760, Math.hypot(b.vx, b.vy) * 1.06 + 8); const ang = off * 0.9 + ctl[i].x * 0.25; b.vx = Math.sin(ang) * sp; b.vy = (i ? 1 : -1) * Math.cos(ang) * sp; p.sw = 0.2; g.hits++; b.last = i; api.P.spark(b.x, b.y, '#fff9b0', 6 + Math.min(8, g.hits / 2 | 0), 200); api.P.ring(b.x, b.y, 'rgba(255,255,255,.8)', 18, 0.25); if (g.hits >= 6 && g.hits % 3 === 0) api.P.text(W / 2, H / 2 - 24, T('Loạt ', 'Rally ') + g.hits + '!', '#fff6a8', 15); api.sound.tone(i ? 560 : 640, 0.05, 'triangle', 0.12); if (g.hits >= 16 && api.cpu()) Hub.unlock('rally'); } }
    if (b.y > H + 10) { g.serve = 0; return api.point(1, T('Ăn điểm!', 'Point!')); } if (b.y < -10) { g.serve = 1; if (api.cpu() && g.hits <= 1) Hub.unlock('ace'); return api.point(0, T('Ăn điểm!', 'Point!')); }
  },
  ai(g, dt, L = 5) { const me = g.p[1], b = g.b; let tx = W / 2, ty = 60; if (b.vy < 0) { const t = (b.y - me.y) / -b.vy; let x = b.x + b.vx * t; for (let k = 0; k < 3; k++) { if (x < CL - 10) x = 2 * (CL - 10) - x; if (x > CR + 10) x = 2 * (CR + 10) - x; } tx = x + (Math.random() - 0.5) * Math.max(6, 40 - 3.6 * L); } const dx = tx - me.x, dy = ty - me.y; return { x: Math.max(-1, Math.min(1, dx / 30)) * 0.92, y: Math.max(-1, Math.min(1, dy / 30)) * 0.5, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    COURT(ctx);
    for (const m of g.marks || []) { ctx.fillStyle = 'rgba(255,255,255,' + (0.35 * m.a).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(m.x, m.y, 5, 3, 0, 0, 7); ctx.fill(); }
    g.p.forEach((p, i) => { const c = i ? '#e8536f' : '#7b68c8', dk = i ? '#b33652' : '#5442a0'; ctx.fillStyle = 'rgba(10,30,40,.25)'; ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 11, 17, 6, 0, 0, 7); ctx.fill();
      const bg = ctx.createRadialGradient(p.x - 4, p.y - 5, 2, p.x, p.y, 14); bg.addColorStop(0, '#fff'); bg.addColorStop(0.25, c); bg.addColorStop(1, dk); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe0c8'; ctx.beginPath(); ctx.arc(p.x, p.y - 3, 7, 0, 7); ctx.fill(); ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(p.x, p.y - 5, 7.2, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(p.x - 7, p.y - 6, 14, 2);
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(p.x - 2.5, p.y - 2, 1.3, 0, 7); ctx.arc(p.x + 2.5, p.y - 2, 1.3, 0, 7); ctx.fill();
      const sw = p.sw > 0 ? (p.sw / 0.2) * 1.4 : 0; ctx.save(); ctx.translate(p.x + 14, p.y); ctx.rotate((i ? 1 : -1) * (0.6 - sw)); ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, i ? 14 : -14); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(0, i ? 24 : -24, 9, 11, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = -6; k <= 6; k += 3) { ctx.moveTo(k, (i ? 24 : -24) - 10); ctx.lineTo(k, (i ? 24 : -24) + 10); ctx.moveTo(-8, (i ? 24 : -24) + k); ctx.lineTo(8, (i ? 24 : -24) + k); } ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, i ? 24 : -24, 9, 11, 0, 0, 7); ctx.stroke(); ctx.restore(); });
    const b = g.b; if (b.x == null) return; if (!b.tr) b.tr = []; const sp = Math.hypot(b.vx || 0, b.vy || 0);
    ctx.fillStyle = 'rgba(10,30,50,' + (0.28 - b.z * 0.008).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(b.x + b.z * 0.4, b.y + 4, 6 - b.z * 0.12, 3, 0, 0, 7); ctx.fill();
    for (let k = 0; k < b.tr.length; k++) { const q = b.tr[k]; ctx.fillStyle = 'rgba(232,245,90,' + (0.05 + k * 0.05 * Math.min(1, sp / 500)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], 3 + k * 0.5, 0, 7); ctx.fill(); }
    const bb = ctx.createRadialGradient(b.x - 2, b.y - b.z - 2, 1, b.x, b.y - b.z, 7); bb.addColorStop(0, '#fbffc8'); bb.addColorStop(1, '#c9d635'); ctx.fillStyle = bb; ctx.beginPath(); ctx.arc(b.x, b.y - b.z, 6.5, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(b.x - 6, b.y - b.z, 6, -0.9, 0.9); ctx.stroke();
  }
});
