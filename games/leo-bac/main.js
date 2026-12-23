// Leo Bậc Thang – cầu thang vô tận rẽ trái rẽ phải. Chạm bên trái hoặc bên phải để bước đúng hướng trước khi thanh thời gian cạn. Càng cao càng nhanh, mỗi 100 bậc một bầu trời mới.
import { arcade, Hub, T, text, bong, irand, clamp, hud } from './arcade.js';
let W = 360; const H = 600, SW = 64, SH = 22, DX = 42, DY = 34, PY = 420;
const SKY = [['#bfe6ff', '#fdf4ff', 'Bầu trời', 'Sky'], ['#ffd2b0', '#fff0e0', 'Hoàng hôn', 'Sunset'], ['#3d3570', '#8a6fb8', 'Đêm sao', 'Starry night'], ['#141230', '#2c2650', 'Vũ trụ', 'Space'], ['#2a1f4a', '#5a2f6a', 'Tinh vân', 'Nebula']];
function more(g) { while (g.st.length < g.i + 40) { const last = g.st[g.st.length - 1]; let d = Math.random() < 0.62 ? last.d : -last.d; if (Math.abs(last.c + d) > 3) d = -d; g.st.push({ c: last.c + d, d, coin: Math.random() < 0.14 }); } }
arcade({
  wide: 1000, resize(w) { W = w; }, /* [w20] sân rộng theo màn hình */
  perks: [['time', '⏳', 'Bền sức', 'Stamina', 'Mỗi bước hồi thêm 6% thời gian', 'Each step refills 6% more time', 3, 50], ['guard', '🪂', 'Dù cứu hộ', 'Parachute', 'Bước sai được tha 1 lần', 'Forgive one misstep', 2, 140], ['coin', '🪙', 'Túi xu', 'Coin pouch', 'Xu trên bậc đáng giá gấp đôi', 'Coins on steps are worth double', 1, 120]],
  coins: (s, g) => s / 10 + g.coins,
  W, H, modes: [['normal', 'Bình thường', 'Normal'], ['fast', 'Thần tốc', 'Turbo']],
  sub: (m) => (m === 'fast' ? T('Thời gian cạn nhanh gấp rưỡi · điểm x1.5', 'Time drains 1.5× faster · score ×1.5') : T('Chạm trái/phải (hoặc ← →) để bước lên', 'Tap left/right (or ← →) to step up')),
  init: (mode, api) => { const g = { mode, st: [{ c: 0, d: 1, coin: false }], i: 0, bar: 1, cam: 0, coins: 0, guard: api.perk('guard'), refill: 0.08 * (1 + api.perk('time') * 0.06), cv: api.perk('coin') ? 2 : 1, hop: 0, face: 1, score: 0, fall: 0 }; more(g); return g; },
  down(x, y, g, api) { const d = x < W / 2 ? -1 : 1; g.pd = d; g.pt = api.t; step(g, api, d); },
  key(c, g, api) { if (c === 'ArrowLeft' || c === 'KeyA' || c === 'KeyF') step(g, api, -1); if (c === 'ArrowRight' || c === 'KeyD' || c === 'KeyJ') step(g, api, 1); },
  update(dt, g, api) { const rate = Math.min(0.7, 0.2 + g.i * 0.0008) * (g.mode === 'fast' ? 1.5 : 1); g.bar -= rate * dt * (g.i ? 1 : 0); g.hop = Math.max(0, g.hop - dt * 7); g.cam += (g.i - g.cam) * Math.min(1, dt * 12);
    if (g.bar <= 0) { g.bar = 0; return over(g, api, T('Hết sức rồi!', 'Out of breath!')); } },
  draw(ctx, g, api) { const z = Math.floor(g.i / 100), s0 = SKY[Math.min(z, SKY.length - 1)], sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, s0[0]); sky.addColorStop(1, s0[1]); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (z >= 2) { ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 40; k++) ctx.fillRect((k * 97) % W, ((k * 61 + g.cam * 6) % H), 2, 2); } else { ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 4; k++) { const y = ((k * 160 + g.cam * 10) % (H + 80)) - 40, x = (k * 113) % W; ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.arc(x + 22, y - 6, 22, 0, 7); ctx.arc(x + 44, y, 16, 0, 7); ctx.fill(); } }
    const sx = (j) => W / 2 + (g.st[j].c - lerpC(g)) * DX, sy = (j) => PY + (g.cam - j) * DY;
    for (let j = Math.max(0, Math.floor(g.cam) - 6); j < Math.min(g.st.length, g.i + 16); j++) { const x = sx(j), y = sy(j); if (y < -30 || y > H + 30) continue; const hue = (j * 7 + z * 60) % 360;
      ctx.fillStyle = 'rgba(30,20,60,.16)'; ctx.fillRect(x - SW / 2 + 5, y + SH, SW - 2, 6);
      ctx.fillStyle = 'hsl(' + hue + ',50%,50%)'; ctx.beginPath(); ctx.roundRect(x - SW / 2, y + 6, SW, SH - 6, [0, 0, 6, 6]); ctx.fill();
      ctx.fillStyle = 'hsl(' + hue + ',55%,62%)'; ctx.beginPath(); ctx.roundRect(x - SW / 2, y + 6, SW - 6, SH - 9, [0, 0, 4, 4]); ctx.fill();
      ctx.fillStyle = 'hsl(' + hue + ',70%,80%)'; ctx.beginPath(); ctx.roundRect(x - SW / 2, y, SW, 9, 4); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x - SW / 2 + 4, y + 2, SW - 8, 2);
      if (g.st[j].coin && j > g.i) { const s = Math.abs(Math.cos(api.t * 4 + j)); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(x, y - 14, 7 * s + 1, 7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#c99a2e'; ctx.lineWidth = 1.5; ctx.stroke(); }
      if (j % 100 === 0 && j > 0) text(ctx, j + '', x, y + 19, 11, '#fff', 'center', 900); }
    const px = sx(g.i), py = sy(g.i) - 14 - Math.sin(g.hop * Math.PI) * 14 + g.fall * g.fall * 400; bong(ctx, px, py, 14, { look: g.face, sq: g.hop * 0.15 });
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(40, 24, W - 80, 16, 8); ctx.fill(); ctx.fillStyle = g.bar < 0.25 ? '#e8536f' : g.bar < 0.5 ? '#f2c14e' : '#3fb47a'; ctx.beginPath(); ctx.roundRect(42, 26, Math.max(6, (W - 84) * clamp(g.bar, 0, 1)), 12, 6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(48, 28, Math.max(0, (W - 96) * clamp(g.bar, 0, 1)), 3);
    if (g.bar < 0.25 && api.state === 'run') { ctx.strokeStyle = 'rgba(232,83,111,' + (0.4 + 0.4 * Math.sin(api.t * 16)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(38, 22, W - 76, 20, 10); ctx.stroke(); }
    const dark = z >= 2; text(ctx, String(g.i), W / 2, 86, 40, dark ? 'rgba(255,255,255,.85)' : 'rgba(53,45,92,.75)', 'center', 900); hud(ctx, [['coin', String(g.coins)]].concat(g.guard ? [['chute', String(g.guard)]] : [], [['star', T(s0[2], s0[3])]]), W / 2, 110, 12.5, dark ? '#e6defa' : '#655e85');
    if (api.state === 'run' && (g.i < 3 || Hub.isTouch)) { const al = g.i < 3 ? 0.6 : 0.3, q = tpx(ctx), r = clamp(46 * ctlK() / q, 34, 90), m = 16 / q, cy = H - r - m; /* [w27] nút gợi ý ≈92px thật, sáng lên khi chạm */
      for (const [x, ch, d] of [[r + m, '◀', -1], [W - r - m, '▶', 1]]) { const on = g.pd === d && api.t - (g.pt || -9) < 0.14; ctx.globalAlpha = on ? 0.9 : al; ctx.fillStyle = on ? '#ece6fb' : '#fff'; ctx.beginPath(); ctx.arc(x, cy, r * (on ? 0.93 : 1), 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(108,88,191,.7)'; ctx.lineWidth = 3 / q; ctx.stroke(); text(ctx, ch, x, cy + r * 0.3, r * 0.8, '#6c58bf', 'center', 900); } ctx.globalAlpha = 1; }
  }
});
function lerpC(g) { const a = Math.floor(g.cam), b = Math.min(g.st.length - 1, a + 1), f = g.cam - a; return g.st[a].c + (g.st[b].c - g.st[a].c) * f; }
function step(g, api, d) { if (api.state !== 'run') return; more(g); const nx = g.st[g.i + 1]; g.face = d;
  if (nx.d !== d) { if (g.guard > 0) { g.guard--; g.bar = Math.max(g.bar - 0.1, 0.05); api.shake(4); Hub.sound.tone(240, 0.1, 'square', 0.06); Hub.toast(T('Suýt ngã! Còn ', 'Close one! Left: ') + g.guard); return; } return over(g, api, T('Hụt chân!', 'Missed a step!')); }
  g.i++; g.hop = 1; g.bar = Math.min(1, g.bar + g.refill); Hub.sound.tone(300 + (g.i % 8) * 40, 0.035, 'triangle', 0.06);
  if (nx.coin) { nx.coin = false; g.coins += g.cv; Hub.sound.tone(990, 0.04, 'triangle', 0.06); if (g.coins >= 40) Hub.unlock('c40'); }
  g.score = Math.floor(g.i * (g.mode === 'fast' ? 1.5 : 1)); if (g.i >= 100) Hub.unlock('s100'); if (g.i >= 500) Hub.unlock('s500'); if (g.i >= 300) Hub.unlock('space');
  if (g.i % 100 === 0) { Hub.sound.play('unlock'); api.P.text(W / 2, 200, '🎉 ' + g.i, '#6c58bf'); } }
function over(g, api, title) { api.shake(7); Hub.vibrate(70); api.end(g.score, { title, lines: [T('Số bậc: ', 'Steps: ') + g.i, T('Xu nhặt: ', 'Coins picked: ') + g.coins] }); }
// [w27] tỉ lệ px thật trên màn / đơn vị game; --ctl-k: hệ số cỡ nút chung
function tpx(ctx) { const c = ctx.canvas; return Math.max(0.2, (c.clientWidth || W) / W); }
let CK = 0; function ctlK() { if (!CK) CK = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')) || 1; return CK * Math.min(1.4, Math.max(1, (Math.min(innerWidth, innerHeight) * 0.07 + 20) / 46)); } // nhân thêm theo cỡ màn: iPad ≈1.4×
