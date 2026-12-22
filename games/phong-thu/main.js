// Phòng Thủ Thành Phố – thiên thạch lao xuống sáu ngôi nhà. Chạm vào bầu trời để bắn tên lửa nổ chặn đường. Bảo vệ thành phố qua từng đợt!
import { arcade, Hub, T, text, panel, rand, pick } from './arcade.js';
import { baked, glow } from './kit.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let W = 360, H = 600, GY = H - 50; const BASE = { x: W / 2, y: GY - 18 };
const H0 = [40, 90, 140, 220, 270, 320], HOUSES = H0.slice();
// [w20] sân co giãn: đất/nhà/bệ phóng bám theo cỡ sân mới
function relay() { GY = H - 50; BASE.x = W / 2; BASE.y = GY - 18; const k = Math.min(W / 360, 1.9); H0.forEach((x, i) => { HOUSES[i] = W / 2 + (x - 180) * k; }); mkSky(); }
// Bầu trời đêm dựng sẵn: trăng, sao, dãy nhà xa mờ, mặt đất có cỏ và đường
let SKY = null; const mkSky = () => (SKY = baked(W, H, (c) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120e2a'); g.addColorStop(0.6, '#2d2558'); g.addColorStop(1, '#5a4790'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.2 + ((i * 37) % 10) / 14).toFixed(2) + ')'; const r = i % 11 ? 0.7 : 1.3; c.beginPath(); c.arc((i * 7919) % W, (i * 104729) % (GY - 120), r, 0, 7); c.fill(); }
  const mg = c.createRadialGradient(W - 70, 90, 4, W - 70, 90, 90); mg.addColorStop(0, 'rgba(255,246,200,.35)'); mg.addColorStop(1, 'rgba(255,246,200,0)'); c.fillStyle = mg; c.fillRect(W - 170, 0, 200, 200); c.fillStyle = '#fff4cf'; c.beginPath(); c.arc(W - 70, 90, 22, 0, 7); c.fill(); c.fillStyle = 'rgba(200,180,120,.35)'; c.beginPath(); c.arc(W - 77, 84, 5, 0, 7); c.arc(W - 62, 97, 4, 0, 7); c.fill();
  c.fillStyle = '#2a2350'; for (let x = 0, k = 0; x < W; k++) { const w = 18 + (k * 13) % 22, h = 30 + (k * 29) % 60; c.fillRect(x, GY - h, w, h); c.fillStyle = 'rgba(255,230,150,.25)'; for (let wy = GY - h + 6; wy < GY - 6; wy += 9) for (let wx = x + 3; wx < x + w - 4; wx += 6) if ((wx * 3 + wy * 7) % 5 === 0) c.fillRect(wx, wy, 2.5, 3); c.fillStyle = '#2a2350'; x += w + 2; }
  const fg = c.createLinearGradient(0, GY, 0, H); fg.addColorStop(0, '#3e6a4a'); fg.addColorStop(0.15, '#2f5238'); fg.addColorStop(1, '#1c2e24'); c.fillStyle = fg; c.fillRect(0, GY, W, H - GY); c.fillStyle = '#5f9a6a'; c.fillRect(0, GY, W, 3);
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, GY + 18, W, 10); c.fillStyle = 'rgba(255,240,180,.35)'; for (let x = 6; x < W; x += 26) c.fillRect(x, GY + 22, 12, 2); }));
mkSky();
function wave(g) { g.wave++; g.toSpawn = Math.round((8 + g.wave * 3) * Math.sqrt(g.k || 1)); g.spawnT = 1; g.ammo = Math.min(30, 14 + g.wave * 2) + (g.ammoP || 0) + ((g.k || 1) < 1 ? 4 : (g.k || 1) > 1.5 ? -4 : (g.k || 1) > 1.2 ? -2 : 0);
  // [w21] mỗi 4 đợt vượt qua: dựng lại 1 ngôi nhà đã sập (có thêm mục tiêu để giữ)
  if (g.wave > 1 && (g.wave - 1) % 4 === 0) { const i = g.h.indexOf(0); if (i >= 0) { g.h[i] = 1; g.rebuilt = 2; } } g.banner = 2; }
function spawnRock(g) { const tgt = pick(g.h.map((h, i) => i).filter((i) => g.h[i]).concat([-1])); const tx = tgt >= 0 ? HOUSES[tgt] : BASE.x, x = rand(10, W - 10), sp = (34 + g.wave * 7 + rand(0, 14)) * (g.k || 1);
  const d = Math.hypot(tx - x, GY + 20); g.r.push({ x, y: -10, sx: x, sy: -10, vx: (tx - x) / d * sp, vy: (GY + 20) / d * sp, split: g.wave >= ((g.k || 1) > 1.2 ? 2 : 3) && Math.random() < 0.18 * (g.k || 1), ufo: false }); }
arcade({
  modes: DIFF, defMode: 'default',
  W, H, fluid: { minH: 470, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  perks: [['ammo', '🚀', 'Kho đạn', 'Arsenal', '+3 tên lửa mỗi đợt', '+3 missiles per wave', 3, 60], ['blast', '💥', 'Nổ to', 'Big blast', 'Vụ nổ rộng hơn 12%', 'Blasts 12% wider', 3, 70]],
  coins: (score) => score / 30,
  sub: () => T('Chạm lên trời để nổ tên lửa chặn thiên thạch', 'Tap the sky to detonate interceptors'),
  init(mode, api) { const g = { k: DK[mode] || 1, dk: mode, ammoP: api.perk('ammo') * 3, blastK: 1 + api.perk('blast') * 0.12, h: HOUSES.map(() => 1), r: [], m: [], ex: [], score: 0, wave: 0, toSpawn: 0, spawnT: 0, ammo: 0, banner: 0, kills: 0, between: 0 }; wave(g); return g; },
  update(dt, g, api) {
    g.banner = Math.max(0, g.banner - dt);
    if (g.toSpawn > 0) { g.spawnT -= dt; if (g.spawnT <= 0) { spawnRock(g); g.toSpawn--; g.spawnT = Math.max(0.35 / g.k, (rand(0.6, 1.4) - g.wave * 0.05) / g.k); } }
    for (const r of g.r) { r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.split && r.y > 180 && !r.done) { r.done = true; for (const s of [-1, 1]) { const tx = HOUSES[Math.floor(Math.random() * 6)], d = Math.hypot(tx - r.x, GY - r.y), sp = Math.hypot(r.vx, r.vy); g.r.push({ x: r.x, y: r.y, sx: r.x, sy: r.y, vx: (tx - r.x) / d * sp + s * 6, vy: (GY - r.y) / d * sp, split: false }); } } }
    for (const m of g.m) { const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), st = 520 * dt; if (d <= st) { m.dead = true; g.ex.push({ x: m.tx, y: m.ty, r: 0, t: 0 }); api.P.ring(m.tx, m.ty, 'rgba(160,255,245,.8)', 40 * g.blastK, 0.4); Hub.sound.tone(180, 0.12, 'sawtooth', 0.08); } else { m.x += dx / d * st; m.y += dy / d * st; } }
    g.m = g.m.filter((m) => !m.dead);
    for (const e of g.ex) { e.t += dt; e.r = (e.t < 0.4 ? 34 * e.t / 0.4 : Math.max(0, 34 * (1 - (e.t - 0.4) / 0.5))) * g.blastK; }
    for (const r of g.r) for (const e of g.ex) if (!r.dead && Math.hypot(r.x - e.x, r.y - e.y) < e.r + 3) { r.dead = true; g.kills++; const ch = (e.ch || 0) + 1, pts = 25 * (1 + Math.floor(g.wave / 3)) * Math.min(4, ch); g.score += pts; api.P.burst(r.x, r.y, '#f29c3c', 10, 100, 100); api.P.spark(r.x, r.y, '#ffe2a8', 6, 180); api.P.text(r.x, r.y - 12, ch > 1 ? '×' + Math.min(4, ch) + ' ' + pts : '+' + pts, ch > 1 ? '#ffd76a' : '#fff', ch > 1 ? 15 : 12); g.ex.push({ x: r.x, y: r.y, r: 0, t: 0.15, chain: true, ch }); }
    g.ex = g.ex.filter((e) => e.t < 0.9);
    for (const r of g.r) if (!r.dead && r.y >= GY - 6) { r.dead = true; api.P.burst(r.x, GY - 8, '#e8536f', 20, 160, 200); api.P.burst(r.x, GY - 8, '#5a4f80', 10, 90, 260); api.P.ring(r.x, GY - 8, '#ffb36b', 50, 0.4); api.shake(6); Hub.vibrate(50); Hub.sound.play('lose');
      let hi = -1, bd = 26; HOUSES.forEach((hx, i) => { if (g.h[i] && Math.abs(hx - r.x) < bd) { bd = Math.abs(hx - r.x); hi = i; } }); if (hi >= 0) g.h[hi] = 0; }
    g.r = g.r.filter((r) => !r.dead && r.y < H);
    if (!g.h.some(Boolean)) return api.end(g.score, { title: T('Thành phố đã sụp đổ', 'The city has fallen'), lines: [T('Đợt ', 'Wave ') + g.wave + ' · ' + g.kills + T(' thiên thạch', ' meteors')] });
    if (g.toSpawn <= 0 && !g.r.length && !g.m.length && !g.ex.length) { if (!g.between) { const bonus = g.h.filter(Boolean).length * 50 + g.ammo * 5; g.score += bonus; api.P.text(W / 2, H / 2, T('Thưởng ', 'Bonus ') + bonus, '#3fb47a'); g.between = 1.6; if (g.wave >= 5) Hub.unlock('w5'); if (g.wave >= 10) Hub.unlock('w10'); if (g.h.every(Boolean)) Hub.unlock('perfect'); } else { g.between -= dt; if (g.between <= 0) { g.between = 0; wave(g); } } }
  },
  down(x, y, g) { if (y > GY - 40 || g.ammo <= 0) { if (g.ammo <= 0) Hub.sound.tone(150, 0.05, 'square', 0.05); return; } g.ammo--; g.m.push({ x: BASE.x, y: BASE.y, tx: x, ty: y }); Hub.sound.tone(800, 0.05, 'sine', 0.06); },
  draw(ctx, g, api) {
    SKY(ctx); ctx.lineCap = 'round';
    for (const r of g.r) { const lg = ctx.createLinearGradient(r.sx, r.sy, r.x, r.y); lg.addColorStop(0, 'rgba(242,156,60,0)'); lg.addColorStop(0.7, 'rgba(242,156,60,.35)'); lg.addColorStop(1, 'rgba(255,200,120,.95)'); ctx.strokeStyle = lg; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(r.sx, r.sy); ctx.lineTo(r.x, r.y); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.stroke();
      glow(ctx, r.x, r.y, 14, r.split ? '#f6a6c5' : '#f29c3c', 0.7); ctx.fillStyle = r.split ? '#ffd0e2' : '#fff6b0'; ctx.beginPath(); ctx.arc(r.x, r.y, 4, 0, 7); ctx.fill(); }
    for (const m of g.m) { ctx.strokeStyle = 'rgba(90,216,208,.25)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(BASE.x, BASE.y); ctx.lineTo(m.x, m.y); ctx.stroke(); ctx.strokeStyle = 'rgba(200,255,250,.8)'; ctx.lineWidth = 1.5; ctx.stroke(); glow(ctx, m.x, m.y, 10, '#5ad8d0', 0.9); ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(m.tx - 5, m.ty - 5); ctx.lineTo(m.tx + 5, m.ty + 5); ctx.moveTo(m.tx + 5, m.ty - 5); ctx.lineTo(m.tx - 5, m.ty + 5); ctx.stroke(); }
    for (const e of g.ex) { const rg = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, Math.max(1, e.r)); rg.addColorStop(0, '#fff'); rg.addColorStop(0.5, e.chain ? '#f2c14e' : '#5ad8d0'); rg.addColorStop(1, 'rgba(123,104,200,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill(); }
    HOUSES.forEach((hx, i) => { if (g.h[i]) { const c = ['#f6a6c5', '#f2c14e', '#a99be0', '#5ad8d0', '#f29c3c', '#9ed8a8'][i]; glow(ctx, hx, GY - 12, 34, 'rgba(255,230,150,1)', 0.18); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(hx - 14, GY - 2, 34, 4); ctx.fillStyle = c; ctx.fillRect(hx - 16, GY - 22, 32, 22); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(hx + 6, GY - 22, 10, 22); ctx.fillStyle = '#8a4a5a'; ctx.beginPath(); ctx.moveTo(hx - 20, GY - 22); ctx.lineTo(hx, GY - 38); ctx.lineTo(hx + 20, GY - 22); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.moveTo(hx - 20, GY - 22); ctx.lineTo(hx, GY - 38); ctx.lineTo(hx - 2, GY - 22); ctx.fill(); const fl = 0.85 + 0.15 * Math.sin(api.t * 3 + i); ctx.fillStyle = 'rgba(255,246,176,' + fl.toFixed(2) + ')'; ctx.fillRect(hx - 9, GY - 16, 7, 7); ctx.fillRect(hx + 3, GY - 16, 7, 7); ctx.fillStyle = '#5a3a2a'; ctx.fillRect(hx - 2, GY - 8, 5, 8); } else { ctx.fillStyle = '#5a4f80'; ctx.beginPath(); ctx.moveTo(hx - 16, GY); ctx.lineTo(hx - 10, GY - 10); ctx.lineTo(hx - 2, GY - 6); ctx.lineTo(hx + 6, GY - 12); ctx.lineTo(hx + 16, GY); ctx.fill(); } });
    { const tm = g.m.length ? g.m[g.m.length - 1] : null, ang = tm ? Math.atan2(tm.ty - BASE.y, tm.tx - BASE.x) : -Math.PI / 2; g.aim = (g.aim ?? -Math.PI / 2) + (ang - (g.aim ?? -Math.PI / 2)) * 0.2; ctx.save(); ctx.translate(BASE.x, GY - 14); ctx.rotate(g.aim + Math.PI / 2); ctx.fillStyle = '#c9bdf5'; ctx.beginPath(); ctx.roundRect(-4.5, -24, 9, 22, 3); ctx.fill(); ctx.fillStyle = '#5ad8d0'; ctx.fillRect(-4.5, -24, 9, 4); ctx.restore();
      const bg2 = ctx.createLinearGradient(0, GY - 22, 0, GY); bg2.addColorStop(0, '#a99be0'); bg2.addColorStop(1, '#5a49a8'); ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(BASE.x, GY, 22, Math.PI, 0); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(BASE.x, GY, 18, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke(); }
    text(ctx, String(g.score), 16, 36, 24, '#fff', 'left', 900); text(ctx, T('Đợt ', 'Wave ') + g.wave, W - 16, 36, 16, '#c9b8ff', 'right', 900);
    { const n = Math.min(g.ammo, 16), x0 = W / 2 - 40 - n * 4; for (let k = 0; k < n; k++) { const x = x0 + k * 8; ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.moveTo(x, H - 30); ctx.lineTo(x + 3, H - 24); ctx.lineTo(x + 3, H - 12); ctx.lineTo(x - 3, H - 12); ctx.lineTo(x - 3, H - 24); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f29c3c'; ctx.fillRect(x - 2, H - 12, 4, 3); }
      text(ctx, String(g.ammo), x0 + n * 8 + 14, H - 14, 15, g.ammo ? '#fff' : '#e8536f', 'left', 900); if (!g.ammo && g.r.length) text(ctx, T('Hết tên lửa!', 'Out of missiles!'), W / 2, H - 36, 12, '#f6a6c5', 'center', 900); }
    if (g.banner > 0) { ctx.globalAlpha = Math.min(1, g.banner); text(ctx, T('Đợt ', 'Wave ') + g.wave, W / 2, H / 2 - 40, 34, '#fff', 'center', 900); if (g.rebuilt) text(ctx, T('🏠 Một ngôi nhà được dựng lại!', '🏠 A house was rebuilt!'), W / 2, H / 2 - 8, 15, '#9ff0c0', 'center', 900); ctx.globalAlpha = 1; } else g.rebuilt = 0;
  }
});
