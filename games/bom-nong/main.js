// Bom Nóng – quả bom đang cháy ngòi! Chạm thật nhanh vào nửa màn của mình đủ số lần để ném bom sang đối thủ. Bom nổ trong tay ai, người đó thua hiệp.
import { duel, Hub, T, text } from './duel.js';
import { rand } from './kit.js';
let W = 360, H = 600;
const api0 = duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  fluid: { minH: 520, maxW: 760, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  W, H, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Chạm liên tục vào nửa của mình khi đang cầm bom · P1 Space · P2 Enter', 'Tap your half fast while holding the bomb · P1 Space · P2 Enter') : T('Chạm thật nhanh để ném bom sang máy', 'Tap fast to throw the bomb to the CPU')),
  init() { return { hold: 0, need: 3, taps: 0, fuse: 10, t: 0, fly: 0, passes: 0, cpuT: 0 }; },
  round(g) { g.hold = Math.random() < 0.5 ? 0 : 1; g.need = 3; g.taps = 0; g.fuse = rand(9, 18); g.t = 0; g.fly = 0; g.passes = 0; g.cpuT = 0.5; g.boom = 0; },
  update(dt, g, ctl, api) {
    g.t += dt; g.fuse -= dt;
    if (g.fly > 0) { g.fly -= dt * 3.2; if (g.fly < 0) g.fly = 0; }
    const h = g.hold; let tap = (ctl[h].a ? 1 : 0);
    if (api.cpu() && h === 1) { g.cpuT -= dt; if (g.cpuT <= 0) { tap = 1; g.cpuT = rand(0.12, 0.26) * Math.max(0.55, 1.45 - api.lv * 0.09); } }
    if (tap && g.fly === 0) { g.taps++; { const yy = h === 0 ? H * 0.72 : H * 0.28; api.P.ring(W / 2, yy, h ? '#e8536f' : '#7b68c8', 70, 0.3); } Hub.vibrate && Hub.vibrate(6); Hub.sound.tone(400 + g.taps * 60, 0.03, 'square', 0.05); if (g.taps >= g.need) { g.hold = 1 - h; g.taps = 0; g.passes++; g.need = Math.min(9, 3 + Math.floor(g.passes / 2)); g.fly = 1; Hub.sound.tone(700, 0.08, 'triangle', 0.1); g.f0 = g.fuse; if (api.cpu() && h === 0 && g.fuse < 1) Hub.unlock('close'); } }
    const beat = g.fuse < 3 ? 0.18 : g.fuse < 6 ? 0.35 : 0.6; g.tick = (g.tick || 0) - dt; if (g.tick <= 0) { g.tick = beat; Hub.sound.tone(g.fuse < 3 ? 1200 : 900, 0.02, 'square', 0.04); }
    if (g.fuse <= 0) { const y = g.hold === 0 ? H * 0.75 : H * 0.25; api.P.burst(W / 2, y, '#f29c3c', 50, 300, 100); api.P.burst(W / 2, y, '#ffe08a', 24, 380, 0); api.P.burst(W / 2, y, '#352d5c', 20, 200, 100); api.P.ring(W / 2, y, '#f29c3c', 220, 0.6); api.P.ring(W / 2, y, '#fff', 140, 0.4); Hub.vibrate(200); Hub.sound.play('boom'); if (api.cpu() && g.passes >= 10) Hub.unlock('hot'); api.point(1 - g.hold, T('BÙM! ', 'BOOM! ') + T('Bom nổ trong tay ', 'It blew up on ') + api.name(g.hold)); }
  },
  ai() { return { x: 0, y: 0, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    const live = api.state === 'play', hot = g.fuse < 3 && live, warm = g.fuse < 6 && live;
    for (const i of [0, 1]) { const y0 = i ? 0 : H / 2, mine = live && g.hold === i; const gr = ctx.createLinearGradient(0, y0, 0, y0 + H / 2);
      const base = i ? ['#fff0f2', '#ffe0e6'] : ['#f1ecff', '#e4dcff']; gr.addColorStop(0, mine ? (hot ? '#ffc9c9' : base[0]) : '#fdf8f1'); gr.addColorStop(1, mine ? (hot ? '#ff9f9f' : base[1]) : '#f6eee3'); ctx.fillStyle = gr; ctx.fillRect(0, y0, W, H / 2); }
    ctx.fillStyle = '#e2d8f2'; ctx.fillRect(0, H / 2 - 2, W, 4);
    // nhãn hai phía
    ctx.save(); ctx.globalAlpha = 0.12; text(ctx, api.name(0), W / 2, H / 2 + 64, 40, '#6c58bf', 'center', 900); ctx.translate(W, 0); ctx.rotate(Math.PI); text(ctx, api.name(1), W / 2, -(H / 2 - 64), 40, '#e8536f', 'center', 900); ctx.restore();
    const y0 = g.hold === 0 ? H * 0.72 : H * 0.28, y1 = g.hold === 0 ? H * 0.28 : H * 0.72, k = g.fly, y = y0 + (y1 - y0) * k, arc = Math.sin(k * Math.PI) * 60;
    const sx = W / 2 + arc, sh = hot ? Math.sin(t * 50) * 3 : warm ? Math.sin(t * 30) * 1.2 : 0, pulse = hot ? 1 + Math.sin(t * 18) * 0.05 : 1;
    if (api.state !== 'ready') {
      if (warm) { const gl = ctx.createRadialGradient(sx, y, 20, sx, y, 110); gl.addColorStop(0, hot ? 'rgba(255,90,60,.45)' : 'rgba(255,160,60,.25)'); gl.addColorStop(1, 'rgba(255,120,60,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(sx, y, 110, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(sx, y + 44, 34 * (1 - Math.sin(k * Math.PI) * 0.4), 8, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(sx + sh, y); ctx.rotate(k * 6); ctx.scale(pulse, pulse);
      const bg = ctx.createRadialGradient(-12, -14, 4, 0, 0, 40); bg.addColorStop(0, '#6a5fa0'); bg.addColorStop(0.5, '#352d5c'); bg.addColorStop(1, '#1d1838'); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, 38, 0, 7); ctx.fill();
      if (hot) { ctx.fillStyle = 'rgba(255,80,60,' + (0.25 + Math.sin(t * 18) * 0.2).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(0, 0, 38, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#4a4270'; ctx.beginPath(); ctx.roundRect(-11, -49, 22, 15, 3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(-13, -13, 9, 12, -0.6, 0, 7); ctx.fill();
      // ngòi cháy ngắn dần theo thời gian còn lại
      const fl = Math.max(0.15, Math.min(1, g.fuse / 12)), ex = 6 + 22 * fl, ey = -50 - 16 * fl;
      ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -48); ctx.quadraticCurveTo(ex * 0.5, ey - 6, ex, ey); ctx.stroke();
      ctx.fillStyle = Math.random() < 0.5 ? '#f2c14e' : '#f29c3c'; ctx.beginPath(); ctx.arc(ex + Math.random() * 4 - 2, ey + Math.random() * 4 - 2, 6 + Math.random() * 4, 0, 7); ctx.fill(); ctx.fillStyle = '#fff8d0'; ctx.beginPath(); ctx.arc(ex, ey, 3, 0, 7); ctx.fill();
      ctx.restore();
      if (live && Math.random() < 0.5) { const fl2 = Math.max(0.15, Math.min(1, g.fuse / 12)); api.P.burst(sx + sh + 6 + 22 * fl2, y - 50 - 16 * fl2, Math.random() < 0.5 ? '#ffd36b' : '#ff8a3c', 1, 70, 120); }
    }
    for (const i of [0, 1]) { if (!live || g.hold !== i || g.fly) continue; ctx.save(); if (i === 1) { ctx.translate(W, H); ctx.rotate(Math.PI); }
      const sc = 1 + Math.sin(t * 10) * 0.04; ctx.save(); ctx.translate(W / 2, H - 66); ctx.scale(sc, sc); ctx.font = '900 26px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.strokeText(T('CHẠM NHANH!', 'TAP FAST!'), 0, 0); ctx.fillStyle = '#e8536f'; ctx.fillText(T('CHẠM NHANH!', 'TAP FAST!'), 0, 0); ctx.restore();
      for (let n = 0; n < g.need; n++) { const on = n < g.taps; ctx.fillStyle = on ? '#3fb47a' : '#fff'; ctx.strokeStyle = on ? '#2a8a5a' : '#d8cdef'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(W / 2 - (g.need - 1) * 15 + n * 30, H - 30, on ? 10 : 9, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.restore(); }
    if (live) { text(ctx, T('Lượt chuyền: ', 'Passes: ') + g.passes, 14, H / 2 + 22, 12, '#9a92b8', 'left', 800); }
  }
});
