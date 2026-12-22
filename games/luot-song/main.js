// Lướt Sóng – Bông lướt trên những con sóng. Giữ để nặng người lao dốc lấy đà, thả để bay qua đỉnh sóng. Tiếp nước êm đúng chiều dốc để được thưởng tốc độ và thêm giờ trước khi mặt trời lặn.
import { arcade, Hub, T, text, bong, rand, clamp, hud } from './arcade.js';
let W = 360, SX = 110; const H = 600, G = 520, BASE = H * 0.64;
const amp = (x) => 50 + Math.min(95, x / 450);
const hy = (x) => BASE - amp(x) * (0.62 * Math.sin(x * 0.0105) + 0.38 * Math.sin(x * 0.0221 + 1.3));
const ISLE = 12000; let TY = new Float32Array(61);
arcade({
  wide: 1100, resize(w) { W = w; SX = 110 + Math.round((w - 360) * 0.12); TY = new Float32Array(Math.ceil(w / 6) + 2); }, /* [w20] sân rộng theo màn hình */
  perks: [['sun', '☀️', 'Hoàng hôn dài', 'Long sunset', 'Thêm 3 giây mỗi ván', '+3 s per run', 3, 60], ['board', '🏄', 'Ván trơn', 'Slick board', 'Mất ít tốc độ hơn khi trượt', 'Lose less speed while riding', 3, 50], ['perfect', '✨', 'Tiếp nước khéo', 'Smooth landing', 'Vùng "Hoàn hảo" rộng hơn', 'Wider "Perfect" landing window', 3, 70]],
  coins: (s) => s / 10,
  W, H, modes: [['normal', 'Bình thường', 'Normal'], ['storm', 'Biển động', 'Stormy']],
  sub: (m) => (m === 'storm' ? T('Sóng cao gấp rưỡi · điểm x1.5', 'Waves 1.5× higher · score ×1.5') : T('Giữ khi xuống dốc · thả khi lên dốc để bay', 'Hold on the way down · release going up to fly')),
  init: (mode, api) => { const g = { mode, x: 0, y: 0, vx: 260, vy: 0, ground: true, hold: false, time: 40 + api.perk('sun') * 3, t: 0, shells: [], gen: 300, got: 0, perfects: 0, streak: 0, best: 0, isle: 1, fric: 1 - api.perk('board') * 0.25, win: 0.3 + api.perk('perfect') * 0.05, air: 0, score: 0, rot: 0 }; g.y = Y(g, 0); return g; },
  down(x, y, g) { g.hold = true; }, up(x, y, g) { g.hold = false; },
  update(dt, g, api) { const k = api.held, hold = g.hold || k.has('Space') || k.has('ArrowDown') || k.has('KeyS'); g.t += dt; g.time -= dt;
    const n = 4, h = dt / n; for (let s = 0; s < n; s++) { g.vy += G * (hold ? 2.3 : 1) * h; g.x += g.vx * h; g.y += g.vy * h; const gy = Y(g, g.x);
      if (g.y >= gy) { const m = S(g, g.x), len = Math.hypot(1, m), tx = 1 / len, ty = m / len; let v = g.vx * tx + g.vy * ty;
        if (!g.ground) { const ang = Math.abs(Math.atan2(g.vy, g.vx) - Math.atan2(ty, tx)); if (g.air > 0.35) { if (ang < g.win) { v *= 1.12; g.perfects++; g.streak++; g.time += 1.5; Hub.sound.tone(660 + Math.min(600, g.streak * 40), 0.08, 'triangle', 0.09); api.P.text(SX, g.y - 40, T('Hoàn hảo! +1,5 s', 'Perfect! +1.5 s'), '#3fb47a'); if (g.streak >= 5) Hub.unlock('streak5'); }
          else if (ang > 0.65) { v *= 0.7; g.streak = 0; Hub.sound.tone(180, 0.1, 'square', 0.07); api.P.text(SX, g.y - 40, T('Ùm!', 'Splash!'), '#e8536f'); api.shake(4); api.P.burst(SX, g.y, '#fff', 10, 140, 300); } } g.ground = true; g.air = 0; }
        v -= (12 * g.fric) * h; v = Math.max(110, v); g.vx = v * tx; g.vy = v * ty; g.y = gy; }
      else if (g.ground && g.y < gy - 2) g.ground = false; }
    if (!g.ground) g.air += dt; g.rot = g.ground ? Math.atan(S(g, g.x)) : g.rot + (Math.atan2(g.vy, g.vx) - g.rot) * Math.min(1, dt * 4);
    const m = g.x / 10; g.score = Math.floor((m + g.got * 5 + g.perfects * 10) * (g.mode === 'storm' ? 1.5 : 1)); if (m >= 1000) Hub.unlock('d1000'); if (m >= 3000) Hub.unlock('d3000');
    const isle = 1 + Math.floor(g.x / ISLE); if (isle > g.isle) { g.isle = isle; g.time += 12; Hub.sound.play('unlock'); Hub.toast(T('🏝️ Qua đảo ' + (isle - 1) + '! +12 giây', '🏝️ Passed island ' + (isle - 1) + '! +12 s')); if (isle >= 3) Hub.unlock('isle2'); }
    while (g.gen < g.x + W + 200) { g.gen += rand(160, 320); const y = Y(g, g.gen) - rand(30, 140); g.shells.push({ x: g.gen, y }); }
    for (const s of g.shells) if (!s.got && Math.hypot(s.x - g.x, s.y - g.y) < 24) { s.got = true; g.got++; Hub.sound.tone(990, 0.04, 'triangle', 0.06); }
    g.shells = g.shells.filter((s) => !s.got && s.x > g.x - SX - 30);
    if (g.time <= 0) { g.time = 0; return api.end(g.score, { title: T('Mặt trời đã lặn', 'The sun has set'), lines: [T('Quãng đường: ', 'Distance: ') + Math.floor(m) + ' m · 🏝️ ' + (g.isle - 1), T('Tiếp nước hoàn hảo: ', 'Perfect landings: ') + g.perfects + ' · 🐚 ' + g.got] }); } },
  draw(ctx, g, api) { const cx = g.x - SX; for (let i = 0; i < TY.length; i++) TY[i] = Y(g, i * 6 + cx); const dusk = clamp(1 - g.time / 40, 0, 1), sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, mix('#8fd0ff', '#5a4f8a', dusk)); sky.addColorStop(0.7, mix('#e6f6ff', '#f6a6c5', dusk)); sky.addColorStop(1, mix('#fff', '#f29c3c', dusk)); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const sy = 80 + (1 - clamp(g.time / 40, 0, 1)) * 330; const halo = ctx.createRadialGradient(270, sy, 30, 270, sy, 70); halo.addColorStop(0, 'rgba(255,240,190,.55)'); halo.addColorStop(1, 'rgba(255,240,190,0)'); ctx.fillStyle = halo; ctx.fillRect(200, sy - 70, 140, 140); ctx.fillStyle = mix('#ffe58a', '#ff9a5a', dusk); ctx.beginPath(); ctx.arc(270, sy, 34, 0, 7); ctx.fill();
    ctx.fillStyle = mix('#b9d8f2', '#8a7ab8', dusk); for (let k = 0; k < 3; k++) { const ix = ((k * 500 - cx * 0.15) % 1500 + 1500) % 1500 - 200; ctx.beginPath(); ctx.ellipse(ix, BASE - 30, 90, 26, 0, Math.PI, 0); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(0, H); for (let i = 0; i < TY.length; i++) ctx.lineTo(i * 6, TY[i] - 10); ctx.lineTo(W, H); ctx.fill();
    const sea = ctx.createLinearGradient(0, BASE - 150, 0, H); sea.addColorStop(0, mix('#5ab8ea', '#4a6fb0', dusk)); sea.addColorStop(1, mix('#2f7fc0', '#2c3f7a', dusk)); ctx.fillStyle = sea; ctx.beginPath(); ctx.moveTo(0, H); for (let i = 0; i < TY.length; i++) ctx.lineTo(i * 6, TY[i]); ctx.lineTo(W, H); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < TY.length; i++) (i ? ctx.lineTo(i * 6, TY[i] + 2) : ctx.moveTo(0, TY[0] + 2)); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 1; i < TY.length - 1; i += 3) { const ph = (i * 0.7 + cx * 0.05) % 6.283; if (Math.sin(ph) > 0.3) { ctx.beginPath(); ctx.arc(i * 6, TY[i] + 7 + Math.sin(ph * 2) * 2, 1.6 + Math.sin(ph) * 1.2, 0, 7); ctx.fill(); } }
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2; for (let k = 1; k <= 3; k++) { ctx.beginPath(); for (let i = 0; i < TY.length; i += 2) (i ? ctx.lineTo(i * 6, TY[i] + 14 + k * 22) : ctx.moveTo(0, TY[0] + 14 + k * 22)); ctx.stroke(); }
    for (const s of g.shells) { const x = s.x - cx; ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x, s.y, 9, Math.PI, 0); ctx.lineTo(x, s.y + 8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#e8869f'; ctx.lineWidth = 1.5; for (const a of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.moveTo(x, s.y + 6); ctx.lineTo(x + Math.sin(a) * 9, s.y - Math.cos(a) * 9); ctx.stroke(); } }
    ctx.save(); ctx.translate(SX, g.y); ctx.rotate(g.rot); ctx.fillStyle = 'rgba(20,60,110,.25)'; ctx.beginPath(); ctx.ellipse(1, 2, 26, 4, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e0822a'; ctx.beginPath(); ctx.ellipse(0, -1, 27, 5.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a84c'; ctx.beginPath(); ctx.ellipse(0, -2.5, 26, 4, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(-18, -3.5, 36, 1.6); ctx.fillStyle = '#e8536f'; ctx.fillRect(-18, -1.8, 36, 1.2); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.moveTo(-20, 2); ctx.lineTo(-24, 8); ctx.lineTo(-16, 3); ctx.fill(); ctx.restore();
    bong(ctx, SX - Math.sin(g.rot) * 18, g.y - Math.cos(g.rot) * 18 - 2, 13, { rot: g.rot * 0.6, sq: g.hold ? 0.12 : 0 });
    if (g.y < 0) { ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.moveTo(SX, 8); ctx.lineTo(SX - 8, 20); ctx.lineTo(SX + 8, 20); ctx.fill(); }
    text(ctx, Math.floor(g.x / 10) + ' m', W / 2, 40, 22, '#352d5c', 'center', 900); const tc = g.time < 8 ? '#e8536f' : '#352d5c'; hud(ctx, [['clock', g.time.toFixed(1) + ' s']], 16, 40, 15, tc, 'left', 900); hud(ctx, [['gem', String(g.got)]], W - 16, 40, 15, '#352d5c', 'right', 900);
    const p = (g.x % ISLE) / ISLE; ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.fillRect(40, 54, W - 80, 6); ctx.fillStyle = '#3fb47a'; ctx.fillRect(40, 54, (W - 80) * p, 6); ctx.fillStyle = '#f2d59a'; ctx.beginPath(); ctx.ellipse(W - 32, 60, 10, 4, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W - 32, 58); ctx.quadraticCurveTo(W - 30, 50, W - 27, 46); ctx.stroke(); ctx.strokeStyle = '#3fb47a'; ctx.beginPath(); ctx.moveTo(W - 27, 46); ctx.lineTo(W - 36, 48); ctx.moveTo(W - 27, 46); ctx.lineTo(W - 19, 49); ctx.stroke();
    if (g.streak >= 2) hud(ctx, [['star', 'x' + g.streak]], W / 2, 84, 14, '#3fb47a', 'center', 900);
  }
});
function Y(g, x) { const k = g.mode === 'storm' ? 1.5 : 1; return BASE - (BASE - hy(x)) * k; }
function S(g, x) { return (Y(g, x + 1) - Y(g, x - 1)) / 2; }
function mix(a, b, t) { const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16); const r = (pa >> 16) + ((pb >> 16) - (pa >> 16)) * t, gg = ((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t, bb = (pa & 255) + ((pb & 255) - (pa & 255)) * t; return 'rgb(' + (r | 0) + ',' + (gg | 0) + ',' + (bb | 0) + ')'; }
