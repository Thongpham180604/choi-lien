// Phòng Thủ Thành Phố – thiên thạch lao xuống sáu ngôi nhà. Chạm vào bầu trời để bắn tên lửa nổ chặn đường. Bảo vệ thành phố qua từng đợt!
import { arcade, Hub, T, text, panel, rand, pick } from './arcade.js';
const W = 360, H = 600, GY = H - 50, BASE = { x: W / 2, y: GY - 18 };
const HOUSES = [40, 90, 140, 220, 270, 320];
function wave(g) { g.wave++; g.toSpawn = 8 + g.wave * 3; g.spawnT = 1; g.ammo = Math.min(30, 14 + g.wave * 2) + (g.ammoP || 0); g.banner = 2; }
function spawnRock(g) { const tgt = pick(g.h.map((h, i) => i).filter((i) => g.h[i]).concat([-1])); const tx = tgt >= 0 ? HOUSES[tgt] : BASE.x, x = rand(10, W - 10), sp = 34 + g.wave * 7 + rand(0, 14);
  const d = Math.hypot(tx - x, GY + 20); g.r.push({ x, y: -10, sx: x, sy: -10, vx: (tx - x) / d * sp, vy: (GY + 20) / d * sp, split: g.wave >= 3 && Math.random() < 0.18, ufo: false }); }
arcade({
  W, H,
  perks: [['ammo', '🚀', 'Kho đạn', 'Arsenal', '+3 tên lửa mỗi đợt', '+3 missiles per wave', 3, 60], ['blast', '💥', 'Nổ to', 'Big blast', 'Vụ nổ rộng hơn 12%', 'Blasts 12% wider', 3, 70]],
  coins: (score) => score / 30,
  sub: () => T('Chạm lên trời để nổ tên lửa chặn thiên thạch', 'Tap the sky to detonate interceptors'),
  init(mode, api) { const g = { ammoP: api.perk('ammo') * 3, blastK: 1 + api.perk('blast') * 0.12, h: HOUSES.map(() => 1), r: [], m: [], ex: [], score: 0, wave: 0, toSpawn: 0, spawnT: 0, ammo: 0, banner: 0, kills: 0, between: 0 }; wave(g); return g; },
  update(dt, g, api) {
    g.banner = Math.max(0, g.banner - dt);
    if (g.toSpawn > 0) { g.spawnT -= dt; if (g.spawnT <= 0) { spawnRock(g); g.toSpawn--; g.spawnT = Math.max(0.35, rand(0.6, 1.4) - g.wave * 0.05); } }
    for (const r of g.r) { r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.split && r.y > 180 && !r.done) { r.done = true; for (const s of [-1, 1]) { const tx = HOUSES[Math.floor(Math.random() * 6)], d = Math.hypot(tx - r.x, GY - r.y), sp = Math.hypot(r.vx, r.vy); g.r.push({ x: r.x, y: r.y, sx: r.x, sy: r.y, vx: (tx - r.x) / d * sp + s * 6, vy: (GY - r.y) / d * sp, split: false }); } } }
    for (const m of g.m) { const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), st = 520 * dt; if (d <= st) { m.dead = true; g.ex.push({ x: m.tx, y: m.ty, r: 0, t: 0 }); Hub.sound.tone(180, 0.12, 'sawtooth', 0.08); } else { m.x += dx / d * st; m.y += dy / d * st; } }
    g.m = g.m.filter((m) => !m.dead);
    for (const e of g.ex) { e.t += dt; e.r = (e.t < 0.4 ? 34 * e.t / 0.4 : Math.max(0, 34 * (1 - (e.t - 0.4) / 0.5))) * g.blastK; }
    for (const r of g.r) for (const e of g.ex) if (!r.dead && Math.hypot(r.x - e.x, r.y - e.y) < e.r + 3) { r.dead = true; g.kills++; g.score += 25 * (1 + Math.floor(g.wave / 3)); api.P.burst(r.x, r.y, '#f29c3c', 10, 100, 100); g.ex.push({ x: r.x, y: r.y, r: 0, t: 0.15, chain: true }); }
    g.ex = g.ex.filter((e) => e.t < 0.9);
    for (const r of g.r) if (!r.dead && r.y >= GY - 6) { r.dead = true; api.P.burst(r.x, GY - 8, '#e8536f', 20, 160, 200); api.shake(6); Hub.vibrate(50); Hub.sound.play('lose');
      let hi = -1, bd = 26; HOUSES.forEach((hx, i) => { if (g.h[i] && Math.abs(hx - r.x) < bd) { bd = Math.abs(hx - r.x); hi = i; } }); if (hi >= 0) g.h[hi] = 0; }
    g.r = g.r.filter((r) => !r.dead && r.y < H);
    if (!g.h.some(Boolean)) return api.end(g.score, { title: T('Thành phố đã sụp đổ', 'The city has fallen'), lines: [T('Đợt ', 'Wave ') + g.wave + ' · ' + g.kills + T(' thiên thạch', ' meteors')] });
    if (g.toSpawn <= 0 && !g.r.length && !g.m.length && !g.ex.length) { if (!g.between) { const bonus = g.h.filter(Boolean).length * 50 + g.ammo * 5; g.score += bonus; api.P.text(W / 2, H / 2, T('Thưởng ', 'Bonus ') + bonus, '#3fb47a'); g.between = 1.6; if (g.wave >= 5) Hub.unlock('w5'); if (g.wave >= 10) Hub.unlock('w10'); if (g.h.every(Boolean)) Hub.unlock('perfect'); } else { g.between -= dt; if (g.between <= 0) { g.between = 0; wave(g); } } }
  },
  down(x, y, g) { if (y > GY - 40 || g.ammo <= 0) { if (g.ammo <= 0) Hub.sound.tone(150, 0.05, 'square', 0.05); return; } g.ammo--; g.m.push({ x: BASE.x, y: BASE.y, tx: x, ty: y }); Hub.sound.tone(800, 0.05, 'sine', 0.06); },
  draw(ctx, g, api) {
    const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1d1838'); gr.addColorStop(1, '#4b3f7a'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 40; i++) ctx.fillRect((i * 97) % W, (i * 53) % (GY - 80), 1.5, 1.5);
    for (const r of g.r) { const lg = ctx.createLinearGradient(r.sx, r.sy, r.x, r.y); lg.addColorStop(0, 'rgba(242,156,60,0)'); lg.addColorStop(1, 'rgba(242,156,60,.8)'); ctx.strokeStyle = lg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r.sx, r.sy); ctx.lineTo(r.x, r.y); ctx.stroke(); ctx.fillStyle = r.split ? '#f6a6c5' : '#fff6b0'; ctx.beginPath(); ctx.arc(r.x, r.y, 3.5, 0, 7); ctx.fill(); }
    for (const m of g.m) { ctx.strokeStyle = 'rgba(90,216,208,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(BASE.x, BASE.y); ctx.lineTo(m.x, m.y); ctx.stroke(); ctx.strokeStyle = '#5ad8d0'; ctx.beginPath(); ctx.moveTo(m.tx - 5, m.ty - 5); ctx.lineTo(m.tx + 5, m.ty + 5); ctx.moveTo(m.tx + 5, m.ty - 5); ctx.lineTo(m.tx - 5, m.ty + 5); ctx.stroke(); }
    for (const e of g.ex) { const rg = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, Math.max(1, e.r)); rg.addColorStop(0, '#fff'); rg.addColorStop(0.5, e.chain ? '#f2c14e' : '#5ad8d0'); rg.addColorStop(1, 'rgba(123,104,200,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#3a325e'; ctx.fillRect(0, GY, W, H - GY);
    HOUSES.forEach((hx, i) => { if (g.h[i]) { const c = ['#f6a6c5', '#f2c14e', '#a99be0', '#5ad8d0', '#f29c3c', '#9ed8a8'][i]; ctx.fillStyle = c; ctx.fillRect(hx - 16, GY - 22, 32, 22); ctx.beginPath(); ctx.moveTo(hx - 20, GY - 22); ctx.lineTo(hx, GY - 38); ctx.lineTo(hx + 20, GY - 22); ctx.fill(); ctx.fillStyle = '#fff6b0'; ctx.fillRect(hx - 9, GY - 16, 7, 7); ctx.fillRect(hx + 3, GY - 16, 7, 7); } else { ctx.fillStyle = '#5a4f80'; ctx.beginPath(); ctx.moveTo(hx - 16, GY); ctx.lineTo(hx - 10, GY - 10); ctx.lineTo(hx - 2, GY - 6); ctx.lineTo(hx + 6, GY - 12); ctx.lineTo(hx + 16, GY); ctx.fill(); } });
    ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.arc(BASE.x, GY, 22, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#a99be0'; ctx.fillRect(BASE.x - 4, GY - 32, 8, 14);
    text(ctx, String(g.score), 16, 36, 24, '#fff', 'left', 900); text(ctx, T('Đợt ', 'Wave ') + g.wave, W - 16, 36, 16, '#c9b8ff', 'right', 900);
    { const n = Math.min(g.ammo, 16), x0 = W / 2 - 40 - n * 4; for (let k = 0; k < n; k++) { const x = x0 + k * 8; ctx.fillStyle = '#5ad8d0'; ctx.beginPath(); ctx.moveTo(x, H - 30); ctx.lineTo(x + 3, H - 24); ctx.lineTo(x + 3, H - 12); ctx.lineTo(x - 3, H - 12); ctx.lineTo(x - 3, H - 24); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#f29c3c'; ctx.fillRect(x - 2, H - 12, 4, 3); }
      text(ctx, String(g.ammo), x0 + n * 8 + 14, H - 14, 15, g.ammo ? '#fff' : '#e8536f', 'left', 900); if (!g.ammo && g.r.length) text(ctx, T('Hết tên lửa!', 'Out of missiles!'), W / 2, H - 36, 12, '#f6a6c5', 'center', 900); }
    if (g.banner > 0) { ctx.globalAlpha = Math.min(1, g.banner); text(ctx, T('Đợt ', 'Wave ') + g.wave, W / 2, H / 2 - 40, 34, '#fff', 'center', 900); ctx.globalAlpha = 1; }
  }
});
