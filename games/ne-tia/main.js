// Né Tia Sáng – sàn đấu tròn đầy tia laser: tia quét, tia xoay, vòng sóng có khe hở. Kéo để di chuyển, nhặt ngọc, sống càng lâu càng tốt. Mỗi 15 giây một đợt mới khó hơn.
import { arcade, Hub, T, text, bong, rand, irand, pick, clamp, hud, icons } from './arcade.js';
import { layer, icon } from './kit.js';
let W = 360, CX = 180; const H = 600, CY = 330, AR = 160;
const segDist = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy || 1), 0, 1); return Math.hypot(px - ax - vx * t, py - ay - vy * t); };
function arena(c, W, H) { const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1c1838'); bg.addColorStop(1, '#2a2350'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 40; k++) { c.beginPath(); c.arc((k * 89.7) % W, (k * 131.3) % H, k % 6 ? 0.7 : 1.2, 0, 7); c.fill(); }
  c.save(); c.shadowColor = 'rgba(123,104,200,.6)'; c.shadowBlur = 24; c.fillStyle = '#2f2a5a'; c.beginPath(); c.arc(CX, CY, AR + 10, 0, 7); c.fill(); c.restore();
  const fl = c.createRadialGradient(CX, CY - AR * 0.3, 10, CX, CY, AR); fl.addColorStop(0, '#4a4290'); fl.addColorStop(1, '#2f2a62'); c.fillStyle = fl; c.beginPath(); c.arc(CX, CY, AR, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1; for (let r = 40; r < AR; r += 40) { c.beginPath(); c.arc(CX, CY, r, 0, 7); c.stroke(); } for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.beginPath(); c.moveTo(CX + Math.cos(a) * 20, CY + Math.sin(a) * 20); c.lineTo(CX + Math.cos(a) * AR, CY + Math.sin(a) * AR); c.stroke(); }
  c.strokeStyle = 'rgba(201,191,240,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(CX, CY, AR, 0, 7); c.stroke();
  // [w20] tinh vân mờ + sàn lục giác + vành đèn neon + cột phát tia quanh sàn đấu (vẽ sẵn)
  for (const [x, y, r, col] of [[CX - 150, 120, 180, 'rgba(232,83,111,.10)'], [CX + 170, H - 90, 200, 'rgba(90,216,208,.09)'], [CX + 120, 140, 140, 'rgba(123,104,200,.14)']]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  c.save(); c.beginPath(); c.arc(CX, CY, AR - 2, 0, 7); c.clip(); c.strokeStyle = 'rgba(160,150,255,.07)'; c.lineWidth = 1; const hs = 16; for (let yy = CY - AR, j = 0; yy < CY + AR + hs; yy += hs * 1.5, j++) for (let xx = CX - AR - (j % 2) * hs * 0.866; xx < CX + AR + hs; xx += hs * 1.732) { c.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; c.lineTo(xx + Math.cos(a) * hs * 0.95, yy + Math.sin(a) * hs * 0.95); } c.closePath(); c.stroke(); } c.restore();
  c.strokeStyle = 'rgba(123,104,255,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(CX, CY, AR + 6, 0, 7); c.stroke(); c.strokeStyle = 'rgba(200,190,255,.8)'; c.lineWidth = 1; c.beginPath(); c.arc(CX, CY, AR + 6, 0, 7); c.stroke();
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8, px = CX + Math.cos(a) * (AR + 22), py = CY + Math.sin(a) * (AR + 22); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(px + 2, py + 4, 9, 5, 0, 0, 7); c.fill(); c.fillStyle = '#3b3470'; c.beginPath(); c.arc(px, py, 8, 0, 7); c.fill(); c.strokeStyle = 'rgba(160,150,255,.6)'; c.lineWidth = 1.5; c.stroke(); const g = c.createRadialGradient(px, py, 0, px, py, 14); g.addColorStop(0, k % 2 ? 'rgba(90,216,208,.9)' : 'rgba(232,83,111,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(px, py, 14, 0, 7); c.fill(); } }
arcade({
  wide: 1000, resize(w) { W = w; CX = w / 2; }, /* [w20] sân rộng theo màn hình */
  perks: [['heart', '❤️', 'Thêm tim', 'Extra heart', 'Thêm 1 tim mỗi ván', '1 more heart per run', 2, 120], ['small', '🔹', 'Nhỏ gọn', 'Compact', 'Thân nhỏ hơn 8%, khó trúng hơn', '8% smaller hitbox', 3, 70], ['sense', '👁️', 'Giác quan', 'Sixth sense', 'Cảnh báo tia sớm hơn 12%', 'Warnings last 12% longer', 3, 60]],
  coins: (s) => s / 10,
  W, H, modes: [['normal', 'Bình thường', 'Normal'], ['chaos', 'Hỗn loạn', 'Chaos']],
  sub: (m) => (m === 'chaos' ? T('Tia dày đặc, nhanh hơn · điểm x1.5', 'Denser, faster beams · score ×1.5') : T('Kéo ở đâu cũng được để di chuyển · vạch mờ là cảnh báo', 'Drag anywhere to move · faint lines are warnings')),
  init: (mode, api) => ({ mode, x: CX, y: CY + 60, hz: [], orbs: [], t: 0, wave: 1, spawn: 1.5, lives: 3 + api.perk('heart'), maxL: 3 + api.perk('heart'), r: 10 * (1 - api.perk('small') * 0.08), warn: 1 + api.perk('sense') * 0.12, inv: 0, safe: 0, got: 0, score: 0, drag: null, orbT: 2 }),
  down(x, y, g) { g.drag = [x, y, g.x, g.y]; },
  move(x, y, d, g) { if (d && g.drag) { g.x = g.drag[2] + (x - g.drag[0]) * 1.2; g.y = g.drag[3] + (y - g.drag[1]) * 1.2; } },
  up(x, y, g) { g.drag = null; },
  update(dt, g, api) { const k = api.held, ch = g.mode === 'chaos'; g.t += dt; g.inv -= dt; g.safe += dt; if (g.safe >= 30) Hub.unlock('nohit');
    let kx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), ky = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0); if (kx || ky) { const l = Math.hypot(kx, ky); g.x += kx / l * 210 * dt; g.y += ky / l * 210 * dt; if (g.drag) g.drag = null; }
    const dx = g.x - CX, dy = g.y - CY, dd = Math.hypot(dx, dy), lim = AR - g.r; if (dd > lim) { g.x = CX + dx / dd * lim; g.y = CY + dy / dd * lim; }
    const wave = 1 + Math.floor(g.t / 15); if (wave > g.wave) { g.wave = wave; Hub.sound.play('unlock'); api.P.text(CX, CY - AR - 14, T('Đợt ', 'Wave ') + wave, '#6c58bf'); }
    g.score = Math.floor((g.t * 10 + g.got * 25) * (ch ? 1.5 : 1)); if (g.t >= 60) Hub.unlock('t60'); if (g.t >= 180) Hub.unlock('t180');
    g.spawn -= dt; if (g.spawn <= 0) { const w = g.wave; g.spawn = Math.max(0.55, 2.3 - w * 0.17) * (ch ? 0.7 : 1); const kinds = ['sweep', 'sweep', 'cross']; if (w >= 2) kinds.push('ring'); if (w >= 3) kinds.push('spin'); if (w >= 4) kinds.push('grid'); if (w >= 5) kinds.push('ring', 'spin');
      const kd = pick(kinds), wt = 0.95 * g.warn * (ch ? 0.85 : 1);
      if (kd === 'sweep') { const a = rand(0, 6.28), off = rand(-AR * 0.8, AR * 0.8); g.hz.push({ k: 'line', a, off, w: 8, warn: wt, on: 0.5, t: 0 }); }
      else if (kd === 'cross') { const a = rand(0, 6.28); g.hz.push({ k: 'line', a, off: 0, w: 8, warn: wt, on: 0.45, t: 0 }, { k: 'line', a: a + Math.PI / 2, off: 0, w: 8, warn: wt, on: 0.45, t: 0 }); }
      else if (kd === 'grid') { const a = rand(0, 3.14); for (const off of [-AR * 0.6, 0, AR * 0.6]) g.hz.push({ k: 'line', a, off, w: 7, warn: wt * 1.15, on: 0.4, t: 0 }); }
      else if (kd === 'ring') g.hz.push({ k: 'ring', r: 0, sp: 95 + w * 6, gap: rand(0, 6.28), gw: 0.9 - Math.min(0.35, w * 0.03), t: 0 });
      else g.hz.push({ k: 'spin', a: rand(0, 6.28), va: pick([-1, 1]) * (0.7 + w * 0.06), n: w >= 6 ? 3 : 2, warn: wt, life: 5, t: 0 }); }
    g.orbT -= dt; if (g.orbT <= 0 && g.orbs.length < 3) { g.orbT = 2.5; const a = rand(0, 6.28), r = rand(20, AR - 24); g.orbs.push({ x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, t: 0 }); }
    for (const o of g.orbs) { o.t += dt; if (Math.hypot(o.x - g.x, o.y - g.y) < g.r + 10) { o.got = true; g.got++; api.P.burst(o.x, o.y, '#5ad8d0', 10, 120, 0); Hub.sound.tone(880 + g.got * 4, 0.05, 'triangle', 0.07); if (g.got >= 50) Hub.unlock('orbs50'); } }
    g.orbs = g.orbs.filter((o) => !o.got && o.t < 8);
    let hit = false; for (const h of g.hz) { h.t += dt;
      if (h.k === 'line') { if (h.t > h.warn && h.t < h.warn + h.on) { const nx = Math.cos(h.a), ny = Math.sin(h.a), ox = CX - ny * h.off, oy = CY + nx * h.off; if (segDist(g.x, g.y, ox - nx * 400, oy - ny * 400, ox + nx * 400, oy + ny * 400) < g.r + h.w / 2 - 2) hit = true; } h.done = h.t > h.warn + h.on + 0.15; }
      else if (h.k === 'ring') { h.r += h.sp * dt; const d = Math.hypot(g.x - CX, g.y - CY); if (Math.abs(d - h.r) < g.r + 3) { let a = Math.atan2(g.y - CY, g.x - CX) - h.gap; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > h.gw / 2) hit = true; } h.done = h.r > AR + 20; }
      else { if (h.t > h.warn) h.a += h.va * dt; if (h.t > h.warn) for (let i = 0; i < h.n; i++) { const a = h.a + i * Math.PI * 2 / h.n; if (segDist(g.x, g.y, CX, CY, CX + Math.cos(a) * AR, CY + Math.sin(a) * AR) < g.r + 3) hit = true; } h.done = h.t > h.warn + h.life; } }
    g.hz = g.hz.filter((h) => !h.done);
    if (hit && g.inv <= 0) { g.lives--; g.inv = 1.3; g.safe = 0; api.shake(7); Hub.vibrate(70); Hub.sound.tone(140, 0.2, 'sawtooth', 0.08); api.P.burst(g.x, g.y, '#e8536f', 20, 180, 0);
      if (g.lives <= 0) return api.end(g.score, { title: T('Trúng tia!', 'Zapped!'), lines: [T('Sống sót: ', 'Survived: ') + g.t.toFixed(1) + ' s · ' + T('đợt ', 'wave ') + g.wave, T('Ngọc: ', 'Orbs: ') + g.got] }); } },
  draw(ctx, g, api) { layer(ctx, W, H, arena, 'arena');
    ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, AR, 0, 7); ctx.clip();
    for (const h of g.hz) { if (h.k === 'line') { const nx = Math.cos(h.a), ny = Math.sin(h.a), ox = CX - ny * h.off, oy = CY + nx * h.off, on = h.t > h.warn;
        ctx.strokeStyle = on ? '#ff6b8a' : 'rgba(255,107,138,' + (0.15 + 0.25 * (h.t / h.warn)) + ')'; ctx.lineWidth = on ? h.w : 2; if (!on) ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(ox - nx * 400, oy - ny * 400); ctx.lineTo(ox + nx * 400, oy + ny * 400); ctx.stroke(); ctx.setLineDash([]);
        if (on) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ox - nx * 400, oy - ny * 400); ctx.lineTo(ox + nx * 400, oy + ny * 400); ctx.stroke(); } }
      else if (h.k === 'ring') { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(CX, CY, Math.max(1, h.r), h.gap + h.gw / 2, h.gap - h.gw / 2 + Math.PI * 2); ctx.stroke(); }
      else { const on = h.t > h.warn; for (let i = 0; i < h.n; i++) { const a = h.a + i * Math.PI * 2 / h.n; ctx.strokeStyle = on ? '#5ad8d0' : 'rgba(90,216,208,.3)'; ctx.lineWidth = on ? 6 : 2; if (!on) ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX + Math.cos(a) * AR, CY + Math.sin(a) * AR); ctx.stroke(); ctx.setLineDash([]); } } }
    ctx.restore();
    for (const o of g.orbs) { const p = 1 + Math.sin(o.t * 6) * 0.15; ctx.fillStyle = 'rgba(90,216,208,.25)'; ctx.beginPath(); ctx.arc(o.x, o.y, 13 * p, 0, 7); ctx.fill(); icon(ctx, 'gem', o.x, o.y, 7.5, { rot: Math.sin(o.t * 3) * 0.25 }); }
    ctx.fillStyle = '#4a4185'; ctx.beginPath(); ctx.arc(CX, CY, 9, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(201,195,255,' + (0.4 + 0.3 * Math.sin(api.t * 4)) + ')'; ctx.beginPath(); ctx.arc(CX, CY, 4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(g.x, g.y + g.r + 2, g.r, 3, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = g.inv > 0 && (api.t * 12 | 0) % 2 ? 0.4 : 1; bong(ctx, g.x, g.y, g.r + 2); ctx.globalAlpha = 1;
    text(ctx, g.t.toFixed(1) + ' s', W / 2, 60, 26, '#fff', 'center', 900); hud(ctx, [['flame', T('Đợt ', 'Wave ') + g.wave], ['gem', String(g.got)]], W / 2, 86, 13, '#c9c3ff'); icons(ctx, 'heart', Math.max(0, g.lives), Math.max(g.lives, g.maxL || g.lives), W / 2, H - 46, 9, 5, 'center');
  }
});
