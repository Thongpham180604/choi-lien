// Cầu Lông Đôi – cầu lông nhìn ngang. Chạy, nhảy và chạm để vụt cầu; kéo xuống lúc đang nhảy để đập cầu, kéo lên để bỏ nhỏ cao. Cầu rơi bên sân ai thì người kia ghi điểm.
import { duel, Hub, T } from './duel.js';
const W = 640, H = 360, GY = H - 40, NX = W / 2, NH = 78, COL = ['#7b68c8', '#e8536f'], REACH = 62;
function simLand(s) { let x = s.x, y = s.y, vx = s.vx, vy = s.vy; for (let k = 0; k < 240; k++) { const dt = 1 / 60; vy += 520 * dt; const f = Math.exp(-1.35 * dt); vx *= f; vy *= f; x += vx * dt; y += vy * dt; if (y >= GY - 6) return x; } return x; }
duel({
  W, H, split: 'lr', rounds: 7,
  hint: (m) => (m === 'duo' ? T('Kéo trái/phải để chạy, kéo lên để nhảy, chạm để vụt · P1 A D W + Space · P2 ← → ↑ + Enter', 'Drag to run, drag up to jump, tap to swing · P1 A D W + Space · P2 ← → ↑ + Enter') : T('Chạm để vụt · đang nhảy kéo xuống để đập cầu!', 'Tap to swing · jump and pull down to smash!')),
  init: () => ({ p: [], s: null, srv: 0, rally: 0 }),
  round(g) { g.p = [{ x: 150, y: GY, vy: 0, sw: 0, cd: 0, f: 1 }, { x: 490, y: GY, vy: 0, sw: 0, cd: 0, f: -1 }]; const sv = g.srv; g.srv = 1 - g.srv; g.s = { x: sv ? 470 : 170, y: GY - 120, vx: 0, vy: -60, last: -1, serve: sv, wait: 1.2, trail: [] }; g.rally = 0; },
  update(dt, g, ctl, api) {
    g.lv = api.lv; const s = g.s;
    g.p.forEach((p, i) => { const c = ctl[i]; p.sw -= dt; p.cd -= dt; const lo = i ? NX + 22 : 20, hi = i ? W - 20 : NX - 22;
      p.x = Math.max(lo, Math.min(hi, p.x + c.x * 270 * dt)); if (c.y < -0.55 && p.y >= GY) p.vy = -520; p.vy += 1500 * dt; p.y = Math.min(GY, p.y + p.vy * dt); if (p.y >= GY) p.vy = 0;
      if (c.a && p.cd <= 0) { p.sw = 0.22; p.cd = 0.32; p.aim = c.y; api.sound.tone(300, 0.04, 'triangle', 0.04);
        const hx = p.x + p.f * 18, hy = p.y - 64, d = Math.hypot(s.x - hx, s.y - hy);
        if (d < REACH && s.last !== i) { const air = p.y < GY - 20, high = s.y < GY - 100; let vx, vy, kind = 'clear';
          if (air && high && c.y > 0.3) { vx = 560; vy = 260; kind = 'smash'; } else if (c.y < -0.3) { vx = 170; vy = -470; kind = 'lob'; } else if (c.y > 0.3) { vx = 190; vy = -260; kind = 'drop'; } else { vx = 330; vy = -360; }
          const towards = i ? -1 : 1; s.vx = towards * vx * (0.95 + Math.random() * 0.1); s.vy = vy; s.last = i; s.wait = 0; g.rally++;
          api.sound.tone(kind === 'smash' ? 1100 : 760, 0.05, 'square', 0.07); api.P.burst(s.x, s.y, kind === 'smash' ? '#f2c14e' : '#fff', kind === 'smash' ? 14 : 5, 140, 0);
          if (kind === 'smash' && api.cpu() && i === 0) Hub.unlock('smash'); if (g.rally >= 20 && api.cpu()) Hub.unlock('rally'); } } });
    if (s.wait > 0) { s.wait -= dt; const sv = g.p[s.serve]; s.x = sv.x + sv.f * 20; s.y = GY - 100 + Math.sin(s.wait * 6) * 6; s.vy = 0; if (s.wait <= 0) { s.vx = (s.serve ? -1 : 1) * 250; s.vy = -380; s.last = s.serve; } return; }
    s.vy += 520 * dt; const f = Math.exp(-1.35 * dt); s.vx *= f; s.vy *= f; const ox = s.x; s.x += s.vx * dt; s.y += s.vy * dt; s.trail.unshift([s.x, s.y]); if (s.trail.length > 8) s.trail.pop();
    if ((ox - NX) * (s.x - NX) <= 0 && s.y > GY - NH) { s.x = ox; s.vx *= -0.25; api.sound.tone(200, 0.05, 'sine', 0.05); }
    if (s.x < 4) { s.x = 4; s.vx = Math.abs(s.vx) * 0.3; } if (s.x > W - 4) { s.x = W - 4; s.vx = -Math.abs(s.vx) * 0.3; }
    if (s.y >= GY - 4) { const side = s.x < NX ? 0 : 1; api.P.burst(s.x, GY, '#fff', 8, 80, 120); return api.point(1 - side, g.rally > 8 ? T('Loạt cầu dài!', 'Long rally!') : ''); }
  },
  ai(g) { const me = g.p[1], s = g.s; if (!me || !s) return null; const lv = g.lv || 1;
    if (s.wait > 0) return { x: Math.max(-1, Math.min(1, (490 - me.x) / 60)), y: 0, a: s.serve === 1 && s.wait < 0.7 };
    const land = s.last !== 1 && s.vx > 0 ? simLand(s) : 490; const err = (10 - lv) * 9 * Math.sin(g.rally * 1.7);
    const target = Math.max(NX + 30, Math.min(W - 30, land + 22 + err)); let x = Math.max(-1, Math.min(1, (target - me.x) / 40));
    const hx = me.x + me.f * 18, d = Math.hypot(s.x - hx, s.y - (me.y - 64)); let y = 0, a = false;
    if (s.last !== 1 && s.x > NX) { if (s.y < GY - 120 && Math.abs(s.x - me.x) < 60 && s.vy > -50 && lv >= 4 && me.y >= GY) y = -1;
      if (d < REACH - 8 && Math.random() < 0.35 + lv * 0.06) { a = true; y = me.y < GY - 20 && s.y < GY - 100 ? 1 : s.x - NX < 70 && s.y > GY - 150 ? -1 : Math.random() < 0.25 ? (Math.random() < 0.5 ? -1 : 1) : 0; } }
    return { x, y, a }; },
  onEnd(i, mode, wins) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#e9e2fb'); sky.addColorStop(1, '#fbf6ee'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // nhà thi đấu: tường gạch nhạt, cửa sổ cao, băng rôn, khán đài
    ctx.fillStyle = 'rgba(123,104,200,.08)'; for (let x = 30; x < W; x += 110) { ctx.beginPath(); ctx.roundRect(x, 22, 60, 70, [30, 30, 4, 4]); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.roundRect(x + 5, 27, 50, 60, [25, 25, 3, 3]); ctx.fill(); ctx.fillStyle = 'rgba(123,104,200,.08)'; }
    ctx.fillStyle = '#5b4f94'; ctx.fillRect(0, GY - 46, W, 10); for (let x = 8; x < W; x += 16) { ctx.fillStyle = ['#7b68c8', '#e8536f', '#f2c14e', '#3fb47a'][(x / 16 | 0) % 4]; ctx.beginPath(); ctx.arc(x, GY - 52 + Math.sin(t * 4 + x) * 1.2, 5, 0, 7); ctx.fill(); } // hàng khán giả
    ctx.fillStyle = '#4fae7a'; ctx.fillRect(0, GY, W, H - GY); ctx.fillStyle = '#3f9a68'; ctx.fillRect(0, GY + 14, W, H - GY - 14); ctx.fillStyle = '#fff'; ctx.fillRect(14, GY, W - 28, 3); ctx.fillRect(14, GY, 3, 10); ctx.fillRect(W - 17, GY, 3, 10); ctx.fillRect(NX - 120, GY, 2, 8); ctx.fillRect(NX + 118, GY, 2, 8); ctx.fillRect(NX - 1, GY, 2, 12);
    ctx.fillStyle = '#9aa0b5'; ctx.fillRect(NX - 2, GY - NH - 6, 4, NH + 6); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(NX - 4, GY - NH, 8, 34); ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let y = GY - NH + 4; y < GY - NH + 34; y += 5) { ctx.moveTo(NX - 4, y); ctx.lineTo(NX + 4, y); } ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(NX - 4, GY - NH - 2, 8, 4); ctx.fillStyle = '#fff'; ctx.fillRect(NX - 3, GY - NH - 6, 6, 5);
    g.p.forEach((p, i) => { if (!p) return; const f = p.f, sw = p.sw > 0 ? 1 - p.sw / 0.22 : 0;
      ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(p.x, GY + 2, 18, 5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x - 6, p.y - 22); ctx.lineTo(p.x - 9, p.y); ctx.moveTo(p.x + 6, p.y - 22); ctx.lineTo(p.x + 9, p.y); ctx.stroke();
      ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.roundRect(p.x - 13, p.y - 50, 26, 30, 9); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y - 62, 13, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(p.x + f * 5, p.y - 64, 2, 0, 7); ctx.fill();
      const ra = (sw > 0 ? -2.2 + sw * 3.2 : -1.9) * f, ax = p.x + f * 10, ay = p.y - 44, rx = ax + Math.sin(ra) * 30 * f, ry = ay - Math.cos(ra) * 30;
      ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(rx, ry); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.strokeStyle = COL[i]; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(rx + Math.sin(ra) * 10 * f, ry - Math.cos(ra) * 10, 8, 12, ra * f, 0, 7); ctx.stroke(); });
    const s = g.s; if (s) { s.trail.forEach(([x, y], k) => { ctx.fillStyle = 'rgba(255,255,255,' + (0.5 - k * 0.06) + ')'; ctx.beginPath(); ctx.arc(x, y, 4 - k * 0.4, 0, 7); ctx.fill(); });
      const a = Math.atan2(s.vy, s.vx); ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a + Math.PI); ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(53,45,92,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(14, -7); ctx.lineTo(14, 7); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(-1, 0, 4, 0, 7); ctx.fill(); ctx.restore();
      if (s.wait > 0 && s.serve === 0) { ctx.font = '700 12px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#352d5c'; ctx.fillText(T('Chạm để phát cầu', 'Tap to serve'), g.p[0].x, GY - 140); } }
  }
});
