// Vật Tay – kim lực chạy qua lại, chạm đúng lúc kim vào vùng xanh để ép tay đối thủ. Chạm trượt vào vùng đỏ sẽ bị trượt tay. Giữ (hoặc giữ phím) để gồng chống đỡ, tốn sức.
import { duel, Hub, T, icon } from './duel.js';
let GR = null;
let W = 360, CX = W / 2; const H = 600, CY = H / 2, COL = ['#7b68c8', '#e8536f'];
duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  wide: 760, resize(w) { W = w; CX = w / 2; GR = null; }, /* [w20] sân rộng theo màn hình */
  W, H, split: 'tb', rounds: 5, aiDelay: 0, // trò canh nhịp: máy tự có sai số theo bậc, không cộng thêm độ trễ phản xạ
  hint: (m) => (m === 'duo' ? T('Chạm khi kim vào vùng xanh · giữ để gồng · P1 Space · P2 Enter', 'Tap when the needle is in the green · hold to brace · P1 Space · P2 Enter') : T('Chạm đúng vùng xanh để ép tay · giữ để gồng chống đỡ', 'Tap in the green to push · hold to brace')),
  init: () => ({ p: [], pos: 0 }),
  round(g) { g.pos = 0; g.time = 0; g.p = [0, 1].map((i) => ({ n: Math.random(), dir: 1, sp: 0.9, st: 100, stun: 0, flash: 0, txt: '', tt: 0, brace: false, perf: 0 })); },
  update(dt, g, ctl, api) {
    g.lv = api.lv; g.time += dt; const zone = Math.max(0.1, 0.26 - g.time * 0.006);
    g.p.forEach((p, i) => { const c = ctl[i]; p.stun -= dt; p.flash -= dt; p.tt -= dt; p.sp = 0.9 + g.time * 0.03;
      p.n += p.dir * p.sp * dt * 1.4; if (p.n > 1) { p.n = 2 - p.n; p.dir = -1; } if (p.n < 0) { p.n = -p.n; p.dir = 1; }
      p.brace = c.hold && !c.a && p.st > 5; if (p.brace) p.st -= 28 * dt; else p.st = Math.min(100, p.st + 14 * dt);
      if (c.a && p.stun <= 0) { const off = Math.abs(p.n - 0.5); let push = 0; const s = i === 0 ? 1 : -1, op = g.p[1 - i];
        if (off < zone * 0.25) { push = 0.15; p.txt = T('HOÀN HẢO!', 'PERFECT!'); p.perf++; api.sound.tone(1000, 0.07, 'square', 0.07); if (api.cpu() && i === 0 && p.perf >= 5) Hub.unlock('perfect'); }
        else if (off < zone * 0.5) { push = 0.09; p.txt = T('Tốt', 'Good'); api.sound.tone(760, 0.05, 'square', 0.06); }
        else if (off < zone) { push = 0.04; p.txt = T('Được', 'OK'); api.sound.tone(560, 0.05, 'triangle', 0.05); }
        else { push = -0.04; p.stun = 0.45; p.txt = T('Trượt tay!', 'Slip!'); api.sound.tone(180, 0.12, 'sawtooth', 0.06); }
        if (push > 0 && op.brace) push *= 0.45; g.pos += s * push; p.tt = 0.6; p.flash = 0.2; if (push > 0) api.P.burst(CX, CY, COL[i], 6 + push * 60, 120, 0); Hub.vibrate && Hub.vibrate(push > 0.1 ? 25 : 10); } });
    if (g.pos >= 1) return api.point(0, T('Ép tay!', 'Pinned!')); if (g.pos <= -1) return api.point(1, T('Ép tay!', 'Pinned!'));
  },
  ai(g, dt) { const me = g.p[1]; if (!me) return null; const lv = g.lv || 1, zone = Math.max(0.1, 0.26 - g.time * 0.006), off = Math.abs(me.n - 0.5);
    const aim = zone * (0.9 - lv * 0.07); const brace = g.pos > 0.45 && me.st > 30 && lv >= 3;
    const go = me.stun <= 0 && off < aim && Math.random() < 0.18 + lv * 0.05; const sloppy = lv < 4 && Math.random() < 0.006 * (5 - lv);
    return { x: 0, y: 0, a: go || sloppy, hold: brace && !go }; },
  onEnd(i, mode, wins) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) { Hub.unlock('win'); if (wins[1] === 0) Hub.unlock('iron'); } },
  draw(ctx, g, t) {
    if (!GR) { /* chuyển sắc nền dựng một lần thay vì mỗi khung hình */ const bg = ctx.createRadialGradient(CX, CY, 40, CX, CY, 380); bg.addColorStop(0, '#6b5a8f'); bg.addColorStop(1, '#2e2646'); const spot = ctx.createRadialGradient(CX, CY, 10, CX, CY, 230); spot.addColorStop(0, 'rgba(255,240,200,.35)'); spot.addColorStop(1, 'rgba(255,240,200,0)'); GR = [bg, spot]; }
    ctx.fillStyle = GR[0]; ctx.fillRect(0, 0, W, H); ctx.fillStyle = GR[1]; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.roundRect(24, 158, W - 40, 300, 22); ctx.fill(); ctx.fillStyle = '#c9a77a'; ctx.beginPath(); ctx.roundRect(20, 150, W - 40, 300, 22); ctx.fill(); ctx.fillStyle = '#d8b88a'; ctx.beginPath(); ctx.roundRect(28, 158, W - 56, 284, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(140,100,60,.25)'; ctx.lineWidth = 1; ctx.beginPath(); for (let y = 172; y < 440; y += 14) { ctx.moveTo(32, y); ctx.bezierCurveTo(120, y + 5, 240, y - 5, W - 32, y); } ctx.stroke(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(CX, CY, 30, 0, 7); ctx.fill(); ctx.fillStyle = '#d8b88a'; ctx.beginPath(); ctx.arc(CX, CY, 26, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(123,104,200,.25)'; ctx.fillRect(28, CY + 8, W - 56, 4); ctx.fillStyle = 'rgba(232,83,111,.25)'; ctx.fillRect(28, CY - 12, W - 56, 4);
    // hai cánh tay: góc theo pos (+ nghiêng về phía P2 = P1 đang thắng)
    const ang = (g.pos || 0) * 1.25;
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(ang);
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; ctx.fillStyle = i ? '#f2c2a0' : '#e8b98f'; ctx.beginPath(); ctx.roundRect(-16, 0, 32, s * 120, 14); ctx.fill(); ctx.fillStyle = COL[i]; ctx.beginPath(); ctx.roundRect(-20, s * 86, 40, s * 50, 10); ctx.fill(); }
    ctx.fillStyle = '#f0c8a6'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.25)'; ctx.lineWidth = 2; for (const k of [-10, -3, 4, 11]) { ctx.beginPath(); ctx.moveTo(k, -14); ctx.lineTo(k, 14); ctx.stroke(); }
    ctx.restore();
    const shake = g.p.some((p) => p && p.flash > 0) ? 2 : 0; if (shake) { ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.beginPath(); ctx.arc(CX, CY, 40, 0, 7); ctx.fill(); }
    // đồng hồ lực mỗi bên
    const zone = Math.max(0.1, 0.26 - (g.time || 0) * 0.006);
    g.p.forEach((p, i) => { if (!p) return; ctx.save(); if (i) { ctx.translate(W, H); ctx.rotate(Math.PI); } const x = 40, y = H - 110, w = W - 80, h = 26;
      ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 13); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.fillRect(x + w * (0.5 - zone), y, w * zone * 2, h); ctx.fillStyle = '#7fd08a'; ctx.fillRect(x + w * (0.5 - zone * 0.5), y, w * zone, h); ctx.fillStyle = '#3fb47a'; ctx.fillRect(x + w * (0.5 - zone * 0.25), y, w * zone * 0.5, h);
      ctx.fillStyle = p.stun > 0 ? '#9aa0b5' : '#352d5c'; ctx.beginPath(); ctx.roundRect(x + w * p.n - 4, y - 8, 8, h + 16, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.roundRect(x, y + h + 12, w, 8, 4); ctx.fill(); ctx.fillStyle = p.brace ? '#f2c14e' : COL[i]; ctx.beginPath(); ctx.roundRect(x, y + h + 12, w * p.st / 100, 8, 4); ctx.fill();
      ctx.font = '700 11px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = p.brace ? '#f2c14e' : '#fff'; ctx.fillText(p.brace ? T('Đang gồng', 'Bracing') : T('Sức gồng (giữ để gồng)', 'Brace (hold)'), x, y + h + 34);
      if (p.tt > 0) { ctx.globalAlpha = Math.min(1, p.tt * 2); ctx.font = '900 22px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = COL[i]; ctx.fillText(p.txt, W / 2, y - 18); ctx.globalAlpha = 1; } ctx.restore(); });
  }
});
