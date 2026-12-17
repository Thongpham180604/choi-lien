// Bom Nóng – quả bom đang cháy ngòi! Chạm thật nhanh vào nửa màn của mình đủ số lần để ném bom sang đối thủ. Bom nổ trong tay ai, người đó thua hiệp.
import { duel, Hub, T, text } from './duel.js';
import { rand } from './kit.js';
const W = 360, H = 600;
duel({
  W, H, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Chạm liên tục vào nửa của mình khi đang cầm bom · P1 Space · P2 Enter', 'Tap your half fast while holding the bomb · P1 Space · P2 Enter') : T('Chạm thật nhanh để ném bom sang máy', 'Tap fast to throw the bomb to the CPU')),
  init() { return { hold: 0, need: 3, taps: 0, fuse: 10, t: 0, fly: 0, passes: 0, cpuT: 0 }; },
  round(g) { g.hold = Math.random() < 0.5 ? 0 : 1; g.need = 3; g.taps = 0; g.fuse = rand(9, 18); g.t = 0; g.fly = 0; g.passes = 0; g.cpuT = 0.5; g.boom = 0; },
  update(dt, g, ctl, api) {
    g.t += dt; g.fuse -= dt;
    if (g.fly > 0) { g.fly -= dt * 3.2; if (g.fly < 0) g.fly = 0; }
    const h = g.hold; let tap = (ctl[h].a ? 1 : 0);
    if (api.cpu() && h === 1) { g.cpuT -= dt; if (g.cpuT <= 0) { tap = 1; g.cpuT = rand(0.12, 0.26); } }
    if (tap && g.fly === 0) { g.taps++; Hub.sound.tone(400 + g.taps * 60, 0.03, 'square', 0.05); if (g.taps >= g.need) { g.hold = 1 - h; g.taps = 0; g.passes++; g.need = Math.min(9, 3 + Math.floor(g.passes / 2)); g.fly = 1; Hub.sound.tone(700, 0.08, 'triangle', 0.1); if (api.cpu() && h === 0 && g.fuse < 1) Hub.unlock('close'); } }
    const beat = g.fuse < 3 ? 0.18 : g.fuse < 6 ? 0.35 : 0.6; g.tick = (g.tick || 0) - dt; if (g.tick <= 0) { g.tick = beat; Hub.sound.tone(g.fuse < 3 ? 1200 : 900, 0.02, 'square', 0.04); }
    if (g.fuse <= 0) { const y = g.hold === 0 ? H * 0.75 : H * 0.25; api.P.burst(W / 2, y, '#f29c3c', 50, 300, 100); api.P.burst(W / 2, y, '#352d5c', 20, 200, 100); Hub.vibrate(200); Hub.sound.play('boom'); if (api.cpu() && g.passes >= 10) Hub.unlock('hot'); api.point(1 - g.hold, T('BÙM! ', 'BOOM! ') + T('Bom nổ trong tay ', 'It blew up on ') + api.name(g.hold)); }
  },
  ai() { return { x: 0, y: 0, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    const hot = g.fuse < 3 && api.state === 'play';
    ctx.fillStyle = g.hold === 1 && api.state === 'play' ? (hot ? '#ffd3d3' : '#ffe8ea') : '#fdf6ee'; ctx.fillRect(0, 0, W, H / 2);
    ctx.fillStyle = g.hold === 0 && api.state === 'play' ? (hot ? '#e3d3ff' : '#efe9ff') : '#fdf6ee'; ctx.fillRect(0, H / 2, W, H / 2); ctx.fillStyle = '#e2d8f2'; ctx.fillRect(0, H / 2 - 2, W, 4);
    const y0 = g.hold === 0 ? H * 0.72 : H * 0.28, y1 = g.hold === 0 ? H * 0.28 : H * 0.72, k = g.fly, y = y0 + (y1 - y0) * k, arc = Math.sin(k * Math.PI) * 60;
    const sx = W / 2 + arc, sh = hot ? Math.sin(t * 50) * 3 : 0;
    if (api.state !== 'ready') { ctx.save(); ctx.translate(sx + sh, y); ctx.rotate(k * 6);
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(0, 0, 38, 0, 7); ctx.fill(); ctx.fillStyle = '#4a4270'; ctx.fillRect(-10, -48, 20, 14); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(-12, -12, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -48); ctx.quadraticCurveTo(14, -64, 24, -60); ctx.stroke();
      ctx.fillStyle = Math.random() < 0.5 ? '#f2c14e' : '#f29c3c'; ctx.beginPath(); ctx.arc(24 + Math.random() * 4 - 2, -60 + Math.random() * 4 - 2, 6 + Math.random() * 4, 0, 7); ctx.fill(); ctx.restore(); }
    for (const i of [0, 1]) { if (api.state !== 'play' || g.hold !== i || g.fly) continue; ctx.save(); if (i === 1) { ctx.translate(W, H); ctx.rotate(Math.PI); }
      text(ctx, T('CHẠM NHANH!', 'TAP FAST!'), W / 2, H - 60, 24, '#e8536f', 'center', 900);
      for (let n = 0; n < g.need; n++) { ctx.fillStyle = n < g.taps ? '#3fb47a' : '#d8cdef'; ctx.beginPath(); ctx.arc(W / 2 - (g.need - 1) * 14 + n * 28, H - 30, 9, 0, 7); ctx.fill(); }
      ctx.restore(); }
    if (api.state === 'play') text(ctx, T('Lượt chuyền: ', 'Passes: ') + g.passes, 14, H / 2 + 22, 12, '#9a92b8', 'left', 800);
  }
});
