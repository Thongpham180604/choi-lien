// Đua Trượt Tuyết – hai làn đường trượt giống hệt nhau. Lách qua giữa các cặp cờ (trượt cờ bị phạt chậm), né cây thông, chạm để cúi người lao nhanh. Về đích trước thắng hiệp.
import { duel, Hub, T } from './duel.js';
// Điện thoại dựng đứng: khung dọc, hai đường trượt cao hơn – nhìn xa hơn, nhân vật to rõ
const PORT = innerHeight > innerWidth * 1.15, W = PORT ? 440 : 640, H = PORT ? 640 : 360, HW = W / 2, SY = PORT ? 150 : 90, LEN = 5200, COL = ['#7b68c8', '#e8536f'];
function course() { const gates = [], trees = []; let y = 420, cx = HW / 2; while (y < LEN - 200) { cx = Math.max(60, Math.min(HW - 60, cx + (Math.random() - 0.5) * 170)); gates.push({ y, x: cx, w: 74 }); y += 230 + Math.random() * 90; }
  for (let k = 0; k < 60; k++) { const ty = 300 + Math.random() * (LEN - 400), tx = 20 + Math.random() * (HW - 40); if (gates.some((g) => Math.abs(g.y - ty) < 60 && Math.abs(g.x - tx) < 70)) continue; trees.push({ x: tx, y: ty }); } return { gates, trees }; }
duel({
  W, H, split: 'lr', rounds: 3,
  hint: (m) => (m === 'duo' ? T('Kéo trái/phải để lách · chạm để cúi người lao nhanh · P1 A D + Space · P2 ← → + Enter', 'Drag left/right to carve · tap to tuck for speed · P1 A D + Space · P2 ← → + Enter') : T('Qua giữa các cặp cờ, né cây thông, về đích trước máy!', 'Pass between the flags, dodge the pines, beat the CPU down!')),
  // [w25] online: chủ phòng và khách có thể khác chiều màn (làn rộng HW khác nhau) → đổi toạ độ ngang theo tỉ lệ làn
  net: { tag: () => HW, view(v, hw) { const k = hw ? HW / hw : 1; if (k === 1) return v; const sx = (o) => { if (o && typeof o.x === 'number') o.x *= k; }; (v.s || []).forEach((s) => { sx(s); s.vx *= k; (s.trail || []).forEach((p) => { p[0] *= k; }); }); if (v.c) { (v.c.gates || []).forEach((q) => { sx(q); q.w *= k; }); (v.c.trees || []).forEach(sx); } return v; },
    fx(kind, f, a, hw) { if (kind === 'P' && hw && typeof a[0] === 'number') { const i = a[0] >= hw ? 1 : 0; a[0] = i * HW + (a[0] - i * hw) * HW / hw; a[1] = SY; } } },
  init: () => ({ s: [], c: null }),
  round(g) { g.c = course(); g.s = [0, 1].map(() => ({ x: HW / 2, y: 0, vx: 0, v: 120, tuck: 0, cd: 0, fall: 0, gi: 0, miss: 0, fx: '', ft: 0 })); g.t = 0; },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.t += dt;
    g.s.forEach((s, i) => { const c = ctl[i]; s.tuck -= dt; s.cd -= dt; s.ft -= dt;
      if (s.fall > 0) { s.fall -= dt; s.v = Math.max(0, s.v - 400 * dt); s.y += s.v * dt; return; }
      if (c.a && s.cd <= 0) { s.tuck = 1.1; s.cd = 2; api.sound.tone(500, 0.05, 'sine', 0.05); }
      const turn = s.tuck > 0 ? 160 : 300; s.vx += (c.x * turn * 4 - s.vx * 4) * dt; s.x = Math.max(14, Math.min(HW - 14, s.x + s.vx * dt));
      const carve = Math.abs(s.vx) / 300, acc = (s.tuck > 0 ? 210 : 120) - carve * 130; s.v = Math.max(60, Math.min(s.tuck > 0 ? 560 : 430, s.v + acc * dt - s.v * 0.08 * dt)); s.trail = s.trail || []; if (!s.trail.length || s.y - s.trail[s.trail.length - 1][1] > 10) { s.trail.push([s.x, s.y]); if (s.trail.length > 40) s.trail.shift(); } const oy = s.y; s.y += s.v * dt;
      const gt = g.c.gates[s.gi]; if (gt && oy < gt.y && s.y >= gt.y) { s.gi++; if (Math.abs(s.x - gt.x) <= gt.w / 2) { s.fx = '✓'; s.ft = 0.4; api.sound.tone(880, 0.04, 'sine', 0.05); } else { s.miss++; s.v *= 0.45; s.fx = T('Trượt cờ!', 'Missed gate!'); s.ft = 0.8; api.sound.tone(200, 0.1, 'sawtooth', 0.05); } }
      for (const tr of g.c.trees) if (Math.abs(tr.y - s.y) < 12 && Math.abs(tr.x - s.x) < 16) { s.fall = 0.9; s.v *= 0.3; s.fx = T('Ngã!', 'Crash!'); s.ft = 0.9; api.P.burst(i * HW + s.x, SY, '#fff', 16, 140, 120); api.sound.tone(140, 0.15, 'square', 0.06); Hub.vibrate && Hub.vibrate(30); s.crashed = true; break; } });
    const d = g.s.map((s) => s.y >= LEN); if (d[0] || d[1]) { if (d[0] && d[1]) return api.tie(T('Về cùng lúc!', 'Dead heat!')); const w = d[0] ? 0 : 1; if (api.cpu() && w === 0 && g.s[0].miss === 0 && !g.s[0].crashed) Hub.unlock('perfect'); return api.point(w, T('Về đích!', 'Finish!')); }
  },
  ai(g) { const me = g.s[1]; if (!me || !g.c) return null; const lv = g.lv || 1; const gt = g.c.gates[me.gi]; let tx = gt ? gt.x + Math.sin(me.gi * 2.3) * (10 - lv) * 3 : HW / 2;
    for (const tr of g.c.trees) if (tr.y > me.y && tr.y < me.y + 80 + lv * 8 && Math.abs(tr.x - me.x) < 26) { tx = tr.x + (me.x < tr.x ? -40 : 40); break; }
    const dy = gt ? gt.y - me.y : 999; return { x: Math.max(-1, Math.min(1, (tx - me.x) / (30 + (10 - lv) * 4))), y: 0, a: me.cd <= 0 && dy > 160 && Math.abs(tx - me.x) < 20 && Math.random() < 0.02 + lv * 0.01 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    for (let i = 0; i < 2; i++) { const s = g.s[i], ox = i * HW, cam = s ? s.y - SY : 0; ctx.save(); ctx.beginPath(); ctx.rect(ox, 0, HW, H); ctx.clip(); ctx.translate(ox, 0);
      const sg = ctx.createLinearGradient(0, 0, HW, 0); sg.addColorStop(0, '#e3ebf8'); sg.addColorStop(0.5, '#fbfcff'); sg.addColorStop(1, '#e3ebf8'); ctx.fillStyle = sg; ctx.fillRect(0, 0, HW, H);
      ctx.fillStyle = 'rgba(170,190,230,.25)'; for (let k = 0; k < 10; k++) { const y = ((k * 97 - cam * 1) % (H + 340) + H + 340) % (H + 340) - 60, x = (k * 53) % HW; ctx.beginPath(); ctx.ellipse(x, y, 26, 6, 0.2, 0, 7); ctx.fill(); }
      if (s) { ctx.strokeStyle = 'rgba(140,160,210,.35)'; ctx.lineWidth = 2; ctx.beginPath(); (s.trail || []).forEach(([x, y], k) => { const yy = y - cam; if (k) ctx.lineTo(x - 5, yy); else ctx.moveTo(x - 5, yy); }); ctx.stroke(); ctx.beginPath(); (s.trail || []).forEach(([x, y], k) => { const yy = y - cam; if (k) ctx.lineTo(x + 5, yy); else ctx.moveTo(x + 5, yy); }); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(160,180,220,.25)'; ctx.lineWidth = 2; for (let k = 0; k < 8; k++) { const y = ((k * 60 - cam) % (H + 120) + H + 120) % (H + 120) - 60; ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(HW / 2, y + 20, HW, y); ctx.stroke(); }
      if (g.c) { const fy = LEN - cam; if (fy < H + 10) { for (let x = 0; x < HW; x += 12) { ctx.fillStyle = Math.floor(x / 12) % 2 ? '#352d5c' : '#fff'; ctx.fillRect(x, fy, 12, 8); } }
        g.c.gates.forEach((gt, k) => { const y = gt.y - cam; if (y < -30 || y > H + 30) return; const c = k % 2 ? '#e8536f' : '#4a8fe0'; for (const s2 of [-1, 1]) { const x = gt.x + s2 * gt.w / 2; ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 26); ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x - s2 * 14, y - 20); ctx.lineTo(x, y - 14); ctx.fill(); } });
        g.c.trees.forEach((tr) => { const y = tr.y - cam; if (y < -40 || y > H + 40) return; ctx.fillStyle = 'rgba(90,110,160,.2)'; ctx.beginPath(); ctx.ellipse(tr.x + 6, y + 1, 16, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#7a5a3a'; ctx.fillRect(tr.x - 3, y - 6, 6, 8); ctx.fillStyle = '#2f7a50'; ctx.beginPath(); ctx.moveTo(tr.x, y - 40); ctx.lineTo(tr.x + 15, y - 6); ctx.lineTo(tr.x - 15, y - 6); ctx.fill(); ctx.fillStyle = '#3d9a64'; ctx.beginPath(); ctx.moveTo(tr.x, y - 40); ctx.lineTo(tr.x - 15, y - 6); ctx.lineTo(tr.x, y - 6); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(tr.x, y - 40); ctx.lineTo(tr.x + 6, y - 28); ctx.lineTo(tr.x - 6, y - 28); ctx.fill(); }); }
      if (s) { const y = SY; ctx.save(); ctx.translate(s.x, y); const lean = s.fall > 0 ? Math.sin(t * 20) * 1.2 : -s.vx / 600; ctx.rotate(lean);
        ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-6, 18); ctx.moveTo(6, -4); ctx.lineTo(6, 18); ctx.stroke();
        const sq = s.tuck > 0 ? 0.25 : 0; ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.roundRect(-9, -20 + sq * 12, 18, 22 - sq * 10, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -26 + sq * 14, 8, 0, 7); ctx.fill(); ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.arc(0, -28 + sq * 14, 8, Math.PI, 0); ctx.fill(); ctx.restore();
        if (s.v > 300) { ctx.strokeStyle = 'rgba(160,180,220,.6)'; ctx.lineWidth = 1.5; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(s.x - 10 + k * 10, y - 30 - k * 5); ctx.lineTo(s.x - 10 + k * 10, y - 50 - k * 5); ctx.stroke(); } }
        if (s.ft > 0) { ctx.font = '900 14px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = s.fx === '✓' ? '#3fb47a' : '#e8536f'; ctx.fillText(s.fx, s.x, y + 40); }
        ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.fillRect(HW - 12, 40, 5, H - 80); ctx.fillStyle = COL[i]; ctx.fillRect(HW - 13, 40 + (H - 80) * Math.min(1, s.y / LEN) - 3, 7, 6); const o = g.s[1 - i]; if (o) { ctx.fillStyle = COL[1 - i]; ctx.fillRect(HW - 13, 40 + (H - 80) * Math.min(1, o.y / LEN) - 2, 7, 4); }
        ctx.font = '800 12px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = '#352d5c'; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.roundRect(4, H - 28, s.miss ? 140 : 70, 22, 11); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.fillText(Math.round(s.v / 10) + ' km/h' + (s.miss ? T(' · trượt cổng ', ' · missed ') + s.miss : ''), 10, H - 12); }
      ctx.restore(); }
    ctx.fillStyle = '#352d5c'; ctx.fillRect(HW - 2, 0, 4, H);
  }
});
