// Ếch Đớp Ruồi – hai chú ếch trên lá sen thi đớp ruồi. Ngắm rồi chạm để phóng lưỡi; ruồi vàng 3 điểm, ong làm choáng. Hết giờ ai nhiều điểm hơn thắng hiệp.
import { duel, Hub, T, icon } from './duel.js';
const GC = {}; // gradient tĩnh: tạo một lần, không cấp phát mỗi khung hình
const W = 640, H = 360, FROG = [[150, H - 52], [490, H - 52]], COL = ['#7b68c8', '#e8536f'], TONG = 300, TIME = 25;
function spawn(g) { const r = Math.random(), k = r < 0.1 ? 'gold' : r < 0.24 ? 'bee' : 'fly'; g.flies.push({ k, x: Math.random() < 0.5 ? -10 : W + 10, y: 50 + Math.random() * 170, vx: 0, vy: 0, t: Math.random() * 9, sp: k === 'gold' ? 150 : k === 'bee' ? 90 : 70 + Math.random() * 40, tx: 100 + Math.random() * 440, ty: 50 + Math.random() * 170 }); }
duel({
  W, H, split: 'lr', rounds: 3,
  hint: (m) => (m === 'duo' ? T('Kéo để ngắm (A D / ← →), chạm để phóng lưỡi · P1 Space · P2 Enter', 'Drag to aim (A D / ← →), tap to flick your tongue · P1 Space · P2 Enter') : T('Đớp nhiều ruồi hơn máy trong 25 giây · ruồi vàng 3 điểm, tránh ong!', 'Catch more flies than the CPU in 25 s · gold = 3, avoid bees!')),
  init: () => ({ f: [], flies: [] }),
  round(g) { g.f = [0, 1].map((i) => ({ ang: i ? -2.2 : -0.95, tg: 0, tl: 0, out: 0, hold: null, sc: 0, stun: 0, cd: 0 })); g.flies = []; for (let k = 0; k < 6; k++) spawn(g); g.time = TIME; g.sp = 0; },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.time -= dt;
    g.sp -= dt; if (g.sp <= 0 && g.flies.length < 9) { spawn(g); g.sp = 0.8; }
    g.flies.forEach((f) => { f.t += dt; if (Math.hypot(f.tx - f.x, f.ty - f.y) < 20 || Math.random() < dt * 0.4) { f.tx = 40 + Math.random() * 560; f.ty = 40 + Math.random() * 190; }
      const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy) || 1; f.vx += (dx / d * f.sp - f.vx) * dt * 2; f.vy += (dy / d * f.sp - f.vy) * dt * 2; f.x += f.vx * dt + Math.sin(f.t * 11) * 0.6; f.y += f.vy * dt + Math.cos(f.t * 9) * 0.6; });
    g.f.forEach((fr, i) => { const c = ctl[i], [fx, fy] = FROG[i]; fr.stun -= dt; fr.cd -= dt;
      if (fr.stun <= 0 && fr.out === 0) { if (c.pos && Math.hypot(c.x, c.y) > 0.4) { const a = Math.atan2(c.y, c.x); fr.ang = Math.max(-Math.PI + 0.15, Math.min(-0.15, a)); } else fr.ang = Math.max(-Math.PI + 0.15, Math.min(-0.15, fr.ang + c.x * 2.4 * dt)); }
      if (c.a && fr.out === 0 && fr.stun <= 0 && fr.cd <= 0) { if (c.tap && c.tap.y < H - 70) { fr.ang = Math.max(-Math.PI + 0.15, Math.min(-0.15, Math.atan2(c.tap.y - fy, c.tap.x - fx))); } fr.out = 1; fr.tl = 0; api.sound.tone(380, 0.05, 'triangle', 0.05); }
      if (fr.out === 1) { fr.tl += dt * 1700; if (fr.tl >= TONG) fr.out = 2; const tx = fx + Math.cos(fr.ang) * fr.tl, ty = fy - 16 + Math.sin(fr.ang) * fr.tl;
        for (const f of g.flies) if (!f.dead && Math.hypot(f.x - tx, f.y - ty) < 16) { f.dead = true; fr.hold = f; fr.out = 2; break; } }
      else if (fr.out === 2) { fr.tl -= dt * 1500; if (fr.hold) { fr.hold.x = fx + Math.cos(fr.ang) * fr.tl; fr.hold.y = fy - 16 + Math.sin(fr.ang) * fr.tl; }
        if (fr.tl <= 0) { fr.tl = 0; fr.out = 0; fr.cd = 0.15; if (fr.hold) { const k = fr.hold.k; if (k === 'bee') { fr.stun = 1.2; fr.sc = Math.max(0, fr.sc - 1); api.sound.tone(160, 0.15, 'sawtooth', 0.07); api.P.burst(fx, fy - 20, '#f2c14e', 10, 120, 100); }
          else { fr.sc += k === 'gold' ? 3 : 1; api.sound.tone(k === 'gold' ? 1200 : 900, 0.06, 'sine', 0.07); api.P.burst(fx, fy - 30, k === 'gold' ? '#f2c14e' : COL[i], 8, 100, 80); if (k === 'gold' && api.cpu() && i === 0) Hub.unlock('gold'); }
          g.flies = g.flies.filter((f) => f !== fr.hold); fr.hold = null; } } } });
    if (g.time <= 0) { const [a, b] = g.f; if (a.sc === b.sc) return api.tie(T('Hòa ', 'Draw ') + a.sc + ' – ' + b.sc); if (api.cpu() && a.sc >= 15) Hub.unlock('glutton'); return api.point(a.sc > b.sc ? 0 : 1, a.sc + ' – ' + b.sc); }
  },
  ai(g) { const me = g.f[1]; if (!me) return null; const lv = g.lv || 1, [fx, fy] = FROG[1];
    if (me.out || me.stun > 0) return { x: 0, y: 0, a: false };
    let best = null, bs = -1e9; for (const f of g.flies) { if (f.dead) continue; const d = Math.hypot(f.x - fx, f.y - fy); if (d > TONG - 10) continue; const s = (f.k === 'gold' ? 3 : f.k === 'bee' ? -5 : 1) * 100 - d * 0.3 - (f.x < 320 ? 30 : 0); if (s > bs) { bs = s; best = f; } }
    if (!best || bs < 0) return { x: Math.sin(performance.now() / 700) * 0.4, y: 0, a: false };
    const lead = 0.12, px = best.x + best.vx * lead, py = best.y + best.vy * lead, want = Math.atan2(py - fy + 16, px - fx), err = (11 - lv) * 0.018 * (Math.random() - 0.5);
    const diff = want + err - me.ang; return { x: Math.max(-1, Math.min(1, diff * 4)), y: 0, a: Math.abs(diff) < 0.06 + (10 - lv) * 0.004 && Math.random() < 0.25 + lv * 0.05 }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    const sky = GC.sky1 || (GC.sky1 = (() => { const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#d7f0e4'); sky.addColorStop(1, '#bfe0d2'); return sky; })()); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(120,180,140,.45)'; ctx.beginPath(); ctx.moveTo(0, H - 70); for (let x = 0; x <= W; x += 32) ctx.lineTo(x, H - 92 - Math.sin(x * 0.02) * 14 - (x % 64 ? 0 : 8)); ctx.lineTo(W, H - 70); ctx.fill(); // bờ lau sậy xa
    const wt = GC.wt2 || (GC.wt2 = (() => { const wt = ctx.createLinearGradient(0, H - 70, 0, H); wt.addColorStop(0, '#9fd3e0'); wt.addColorStop(1, '#6eb3c8'); return wt; })()); ctx.fillStyle = wt; ctx.fillRect(0, H - 70, W, 70);
    for (const [x, y, r] of [[60, H - 22, 16], [270, H - 40, 12], [400, H - 18, 18], [590, H - 36, 13]]) { ctx.fillStyle = '#6fb06d'; ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 0.5, 0, 0.3, 6.1); ctx.lineTo(x, y); ctx.fill(); } // lá sen nhỏ
    ctx.fillStyle = '#f6a6c5'; for (const x of [270, 590]) { ctx.beginPath(); for (let j = 0; j < 5; j++) ctx.ellipse(x - 4 + j * 2, H - 50, 3, 8, (j - 2) * 0.4, 0, 7); ctx.fill(); } ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2; for (let k = 0; k < 6; k++) { const x = (k * 120 + t * 14) % (W + 60) - 30; ctx.beginPath(); ctx.moveTo(x, H - 30 + (k % 2) * 16); ctx.lineTo(x + 30, H - 30 + (k % 2) * 16); ctx.stroke(); }
    ctx.fillStyle = '#6fb06d'; for (const x of [20, 300, 340, 620]) { ctx.fillRect(x, H - 140, 5, 80); ctx.beginPath(); ctx.ellipse(x + 2, H - 150, 6, 16, 0, 0, 7); ctx.fillStyle = '#9a6a4a'; ctx.fill(); ctx.fillStyle = '#6fb06d'; }
    g.flies.forEach((f) => { if (f.dead && !g.f.some((fr) => fr.hold === f)) return; ctx.save(); ctx.translate(f.x, f.y); const wf = Math.sin(t * 60) * 0.5 + 0.5;
      ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.ellipse(-4, -5, 6, 3 + wf * 2, -0.5, 0, 7); ctx.ellipse(4, -5, 6, 3 + wf * 2, 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = f.k === 'gold' ? '#f2c14e' : f.k === 'bee' ? '#f2c14e' : '#352d5c'; ctx.beginPath(); ctx.ellipse(0, 0, f.k === 'bee' ? 8 : 6, 5, 0, 0, 7); ctx.fill();
      if (f.k === 'bee') { ctx.fillStyle = '#352d5c'; ctx.fillRect(-2, -5, 2, 10); ctx.fillRect(3, -5, 2, 10); } if (f.k === 'gold') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 9 + Math.sin(t * 8) * 2, 0, 7); ctx.stroke(); } ctx.restore(); });
    g.f.forEach((fr, i) => { if (!fr) return; const [fx, fy] = FROG[i];
      ctx.fillStyle = '#5fa85a'; ctx.beginPath(); ctx.ellipse(fx, fy + 18, 56, 14, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#4c9448'; ctx.beginPath(); ctx.moveTo(fx, fy + 18); ctx.lineTo(fx + 56, fy + 12); ctx.lineTo(fx + 50, fy + 22); ctx.fill();
      if (!fr.out) { ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, fy - 16); ctx.lineTo(fx + Math.cos(fr.ang) * 90, fy - 16 + Math.sin(fr.ang) * 90); ctx.stroke(); ctx.setLineDash([]); }
      if (fr.tl > 0) { ctx.strokeStyle = '#f48aa8'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(fx, fy - 14); ctx.lineTo(fx + Math.cos(fr.ang) * fr.tl, fy - 16 + Math.sin(fr.ang) * fr.tl); ctx.stroke(); ctx.lineCap = 'butt'; }
      const sq = fr.out === 1 ? 0.08 : 0; ctx.save(); ctx.translate(fx, fy); ctx.scale(1 + sq, 1 - sq); ctx.fillStyle = i ? '#8fd88a' : '#7ccf7a'; ctx.beginPath(); ctx.ellipse(0, 0, 30, 22, 0, 0, 7); ctx.fill();
      ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.ellipse(0, 8, 18, 8, 0, 0, Math.PI); ctx.fill();
      for (const s of [-1, 1]) { ctx.fillStyle = '#7ccf7a'; ctx.beginPath(); ctx.arc(s * 13, -18, 10, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 13, -18, 7, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(s * 13 + Math.cos(fr.ang) * 2.5, -18 + Math.sin(fr.ang) * 2.5, 3.5, 0, 7); ctx.fill(); }
      if (fr.stun > 0) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.09; icon(ctx, 'star', Math.cos(a) * 18, -34 + Math.sin(a) * 5, 5); } ctx.restore();
      ctx.font = '900 22px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = COL[i]; ctx.fillText(String(fr.sc), fx, fy + 50); });
    if (g.time != null) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(W / 2 - 38, 34, 76, 26, 13); ctx.fill(); icon(ctx, 'clock', W / 2 - 20, 47, 8, { c: g.time < 5 ? '#e8536f' : '#6c58bf' }); ctx.font = '900 17px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = g.time < 5 ? '#e8536f' : '#352d5c'; ctx.fillText(String(Math.max(0, Math.ceil(g.time))), W / 2 + 8, 53); }
  }
});
