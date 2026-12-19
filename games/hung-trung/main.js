// Hứng Trứng – năm cô gà mái đẻ trứng liên tục, kéo giỏ để hứng. Trứng vàng nhiều điểm, tránh quả bom! Hứng liền mạch để vào chế độ Sốt.
import { arcade, Hub, T, text, panel, rand, irand, clamp, icon, icons } from './arcade.js';
const W = 360, H = 600, BY = 538, HENY = 92;
const KIND = { egg: [1, '#fff8ec'], blue: [3, '#bfe0ff'], gold: [5, '#f2c14e'], bomb: [0, '#352d5c'], heart: [0, '#f6a6c5'] };
arcade({
  perks: [['wide', '🧺', 'Giỏ rộng', 'Wide basket', 'Giỏ rộng hơn 10%', 'Basket 10% wider', 3, 40], ['heart', '❤️', 'Thêm tim', 'Extra heart', 'Bắt đầu với thêm 1 tim', 'Start with 1 more heart', 2, 120], ['magnet', '🧲', 'Nam châm vàng', 'Gold magnet', 'Trứng vàng bị hút về giỏ', 'Golden eggs drift toward the basket', 3, 80]],
  coins: (s) => s / 3,
  W, H, modes: [['normal', 'Bình thường', 'Normal'], ['rush', 'Tăng tốc', 'Rush']],
  sub: (m) => (m === 'rush' ? T('Trứng rơi nhanh gấp rưỡi · chỉ 1 tim · điểm x2', 'Eggs fall 1.5× faster · 1 heart · double points') : T('Kéo giỏ hoặc dùng ← → · tránh bom 💣', 'Drag the basket or use ← → · avoid bombs 💣')),
  init: (mode, api) => ({ mode, x: W / 2, tx: W / 2, bw: 70 * (1 + api.perk('wide') * 0.1), eggs: [], score: 0, lives: mode === 'rush' ? 1 : 3 + api.perk('heart'), maxL: mode === 'rush' ? 1 : 3 + api.perk('heart'), mag: api.perk('magnet'), t: 0, next: 1, combo: 0, fever: 0, golds: 0, hens: [0, 1, 2, 3, 4].map(() => ({ lay: 0, sq: 0 })), cracks: [], inv: 0 }),
  move(x, y, d, g) { g.tx = x; },
  down(x, y, g) { g.tx = x; },
  update(dt, g, api) { const k = api.held, sp = 310; g.t += dt; g.inv -= dt;
    if (k.has('ArrowLeft') || k.has('KeyA')) g.tx = g.x - sp * dt * 3; if (k.has('ArrowRight') || k.has('KeyD')) g.tx = g.x + sp * dt * 3;
    const dx = clamp(g.tx - g.x, -sp * 2 * dt, sp * 2 * dt); g.x = clamp(g.x + dx, g.bw / 2, W - g.bw / 2);
    const lvl = 1 + g.score / 60, fall = (g.mode === 'rush' ? 1.5 : 1) * Math.min(3.4, 0.9 + lvl * 0.13);
    g.next -= dt; if (g.next <= 0) { g.next = Math.max(0.24, 1.25 - lvl * 0.075) * (g.mode === 'rush' ? 0.75 : 1); const h = irand(0, 4), r = Math.random();
      const kind = r < 0.1 + Math.min(0.12, lvl * 0.01) ? 'bomb' : r < 0.17 + Math.min(0.12, lvl * 0.01) ? 'gold' : r < 0.32 ? 'blue' : r < 0.335 && g.lives < g.maxL ? 'heart' : 'egg';
      g.hens[h].lay = 0.25; g.eggs.push({ x: 40 + h * 70, y: HENY + 22, vy: 60, kind, rot: 0, wob: rand(-1, 1) }); }
    g.fever = Math.max(0, g.fever - dt); g.hens.forEach((h) => { h.lay = Math.max(0, h.lay - dt); });
    for (const e of g.eggs) { e.vy += 260 * fall * dt; e.vy = Math.min(e.vy, 230 * fall + 80); e.y += e.vy * dt; e.rot += e.wob * dt * 2;
      if (e.kind === 'gold' && g.mag) e.x += clamp(g.x - e.x, -1, 1) * (40 + g.mag * 45) * dt;
      if (!e.done && e.y > BY - 14 && e.y < BY + 16 && Math.abs(e.x - g.x) < g.bw / 2 + 6) { e.done = true;
        if (e.kind === 'bomb') { if (g.inv > 0) continue; api.shake(8); Hub.vibrate(80); g.combo = 0; g.fever = 0; api.P.burst(e.x, BY, '#352d5c', 24, 200, 200); Hub.sound.tone(120, 0.25, 'sawtooth', 0.1); g.lives--; g.inv = 1; if (g.lives <= 0) return over(g, api, T('Trúng bom!', 'Boom!')); continue; }
        if (e.kind === 'heart') { g.lives = Math.min(g.maxL, g.lives + 1); Hub.sound.play('bonus'); api.P.text(e.x, BY - 30, T('+1 tim', '+1 heart'), '#e8536f'); continue; }
        g.combo++; if (g.combo >= 20 && g.fever <= 0 && g.combo % 20 === 0) { g.fever = 6; Hub.sound.play('unlock'); Hub.toast(T('Sốt! Điểm x2 trong 6 giây', 'Fever! Double points for 6 s')); Hub.unlock('fever'); }
        const pts = KIND[e.kind][0] * (g.fever > 0 ? 2 : 1) * (g.mode === 'rush' ? 2 : 1); g.score += pts; if (e.kind === 'gold') { g.golds++; if (g.golds >= 10) Hub.unlock('gold10'); }
        api.P.text(e.x, BY - 30, '+' + pts, e.kind === 'gold' ? '#c99a2e' : '#6c58bf'); api.P.burst(e.x, BY - 8, KIND[e.kind][1], 6, 90, 200); Hub.sound.tone(500 + Math.min(500, g.combo * 10), 0.05, 'triangle', 0.08);
        if (g.score >= 100) Hub.unlock('s100'); if (g.score >= 300) Hub.unlock('s300'); }
      if (!e.done && e.y > H - 30) { e.done = true; if (e.kind === 'bomb' || e.kind === 'heart') continue; g.cracks.push({ x: e.x, t: 1.5, c: KIND[e.kind][1] }); g.combo = 0; Hub.sound.tone(180, 0.12, 'square', 0.07); api.P.burst(e.x, H - 30, '#f2c14e', 10, 120, 300);
        if (g.mode !== 'rush' || e.kind !== 'egg') { g.lives--; api.shake(4); if (g.lives <= 0) return over(g, api, T('Vỡ trứng rồi!', 'Eggs broken!')); } } }
    g.eggs = g.eggs.filter((e) => !e.done); g.cracks = g.cracks.filter((c) => (c.t -= dt) > 0); },
  draw(ctx, g, api) {
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#cfe9ff'); sky.addColorStop(1, '#fff4dc'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (g.fever > 0) { ctx.fillStyle = 'rgba(242,156,60,' + (0.12 + Math.sin(api.t * 10) * 0.05) + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = '#b98a5a'; ctx.fillRect(0, HENY + 14, W, 10); ctx.fillStyle = '#9ed8a8'; ctx.fillRect(0, H - 34, W, 34);
    g.hens.forEach((h, i) => { const x = 40 + i * 70, y = HENY - (h.lay > 0 ? 4 : 0); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y, 24, 20, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x - 6, y - 22, 5, 0, 7); ctx.arc(x + 2, y - 24, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(x + 20, y - 6); ctx.lineTo(x + 30, y - 2); ctx.lineTo(x + 20, y + 2); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x + 10, y - 8, 2.6, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x + 12, y + 1, 3.5, 0, 7); ctx.fill(); });
    for (const c of g.cracks) { ctx.globalAlpha = Math.min(1, c.t); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(c.x, H - 24, 14, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = c.c; ctx.beginPath(); ctx.ellipse(c.x - 12, H - 26, 7, 4, 0.4, 0, 7); ctx.ellipse(c.x + 12, H - 26, 7, 4, -0.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    for (const e of g.eggs) { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot * 0.3);
      if (e.kind === 'bomb') { ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(4, -10); ctx.quadraticCurveTo(10, -18, 6, -22); ctx.stroke(); ctx.fillStyle = (api.t * 8 | 0) % 2 ? '#f2c14e' : '#e8536f'; ctx.beginPath(); ctx.arc(6, -22, 3.5, 0, 7); ctx.fill(); }
      else if (e.kind === 'heart') { icon(ctx, 'heart', 0, 0, 11); }
      else { ctx.fillStyle = KIND[e.kind][1]; ctx.strokeStyle = 'rgba(53,45,92,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 10, 13, 0, 0, 7); ctx.fill(); ctx.stroke(); if (e.kind === 'gold') { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-3, -5, 3, 4, 0, 0, 7); ctx.fill(); } if (e.kind === 'blue') { ctx.fillStyle = '#7aa8de'; ctx.beginPath(); ctx.arc(3, 2, 2, 0, 7); ctx.arc(-3, -3, 1.5, 0, 7); ctx.fill(); } }
      ctx.restore(); }
    const bx = g.x, bw = g.bw; ctx.globalAlpha = g.inv > 0 && (api.t * 12 | 0) % 2 ? 0.5 : 1; ctx.fillStyle = '#c99a62'; ctx.beginPath(); ctx.moveTo(bx - bw / 2, BY - 8); ctx.lineTo(bx + bw / 2, BY - 8); ctx.lineTo(bx + bw / 2 - 10, BY + 26); ctx.lineTo(bx - bw / 2 + 10, BY + 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#a07444'; ctx.lineWidth = 2; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(bx - bw / 2 + 4, BY - 8 + k * 8.5); ctx.lineTo(bx + bw / 2 - 4, BY - 8 + k * 8.5); ctx.stroke(); } ctx.fillStyle = '#8a6440'; ctx.fillRect(bx - bw / 2 - 3, BY - 12, bw + 6, 6); ctx.globalAlpha = 1;
    text(ctx, String(g.score), W / 2, 170, 46, 'rgba(53,45,92,.18)', 'center', 900);
    icons(ctx, 'heart', Math.max(0, g.lives), g.maxL, 12, 26, 8); if (g.combo >= 5) text(ctx, T('Chuỗi ', 'Streak ') + g.combo + (g.fever > 0 ? T(' · SỐT x2', ' · FEVER x2') : ''), W - 12, 30, 14, g.fever > 0 ? '#e8536f' : '#6c58bf', 'right', 900);
  }
});
function over(g, api, title) { api.shake(6); api.end(g.score, { title, lines: [T('Trứng vàng: ', 'Golden eggs: ') + g.golds] }); }
