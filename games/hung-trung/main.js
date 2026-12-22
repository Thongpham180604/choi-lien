// Hứng Trứng – năm cô gà mái đẻ trứng liên tục, kéo giỏ để hứng. Trứng vàng nhiều điểm, tránh quả bom! Hứng liền mạch để vào chế độ Sốt.
import { arcade, Hub, T, text, panel, rand, irand, clamp, icon, icons } from './arcade.js';
let W = 360, NH = 5; const H = 600, BY = 538, HENY = 92; // [w20] sân rộng theo màn hình: thêm gà mái khi sân rộng
const henX = (i) => W / 2 + (i - (NH - 1) / 2) * 70;
const KIND = { egg: [1, '#fff8ec'], blue: [3, '#bfe0ff'], gold: [5, '#f2c14e'], bomb: [0, '#352d5c'], heart: [0, '#f6a6c5'] };
const EGG = {}; let BASK = null;
function eggGrad(ctx, c) { const g = ctx.createRadialGradient(-3, -5, 1, 0, 0, 14); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, c); g.addColorStop(1, c === '#f2c14e' ? '#c9922a' : c === '#bfe0ff' ? '#86b4e0' : '#e8d9c2'); return g; }
// Cảnh nông trại vẽ sẵn (×2): trời, đồi, chuồng gỗ, hàng rào, cỏ
let FARM = null;
function farm() {
  if (FARM) return FARM; const S = 2, c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const x = c.getContext('2d'); x.scale(S, S);
  const sk = x.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, '#bfe3ff'); sk.addColorStop(0.7, '#e9f6ff'); sk.addColorStop(1, '#fff4dc'); x.fillStyle = sk; x.fillRect(0, 0, W, H);
  const sun = x.createRadialGradient(W - 60, 190, 4, W - 60, 190, 60); sun.addColorStop(0, 'rgba(255,240,180,1)'); sun.addColorStop(0.35, 'rgba(255,232,160,.8)'); sun.addColorStop(1, 'rgba(255,232,160,0)'); x.fillStyle = sun; x.fillRect(W - 140, 110, 160, 160);
  x.fillStyle = '#bfe3b4'; x.beginPath(); x.moveTo(0, 470); x.quadraticCurveTo(W * 0.25, 410, W * 0.53, 455); x.quadraticCurveTo(W * 0.78, 420, W, 450); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.fillStyle = '#a8d89b'; x.beginPath(); x.moveTo(0, 500); x.quadraticCurveTo(W * 0.39, 460, W, 505); x.lineTo(W, H); x.lineTo(0, H); x.fill();
  x.save(); x.translate(W - 360, 0); x.fillStyle = '#c25b4a'; x.fillRect(250, 430, 70, 50); x.fillStyle = '#9e4436'; x.beginPath(); x.moveTo(244, 432); x.lineTo(285, 402); x.lineTo(326, 432); x.fill(); x.fillStyle = '#fff'; x.fillRect(274, 448, 22, 32); x.strokeStyle = '#c25b4a'; x.lineWidth = 2; x.beginPath(); x.moveTo(274, 448); x.lineTo(296, 480); x.moveTo(296, 448); x.lineTo(274, 480); x.stroke(); x.restore();
  x.fillStyle = '#e9dcc4'; for (let k = 0; k < W; k += 24) { x.fillRect(k + 4, 492, 6, 28); } x.fillRect(0, 498, W, 4); x.fillRect(0, 510, W, 4);
  const gr = x.createLinearGradient(0, H - 40, 0, H); gr.addColorStop(0, '#8fd08f'); gr.addColorStop(1, '#6fb877'); x.fillStyle = gr; x.fillRect(0, H - 36, W, 36);
  x.strokeStyle = '#5ea866'; x.lineWidth = 1.2; let sd = 5; const rr = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); x.beginPath(); for (let k = 0; k < W / 4; k++) { const gx = rr() * W, gy = H - 30 + rr() * 26; x.moveTo(gx, gy); x.lineTo(gx + (rr() - 0.5) * 4, gy - 5); } x.stroke();
  return (FARM = c);
}
arcade({
  perks: [['wide', '🧺', 'Giỏ rộng', 'Wide basket', 'Giỏ rộng hơn 10%', 'Basket 10% wider', 3, 40], ['heart', '❤️', 'Thêm tim', 'Extra heart', 'Bắt đầu với thêm 1 tim', 'Start with 1 more heart', 2, 120], ['magnet', '🧲', 'Nam châm vàng', 'Gold magnet', 'Trứng vàng bị hút về giỏ', 'Golden eggs drift toward the basket', 3, 80]],
  coins: (s) => s / 3,
  W, H, wide: 1100, resize(w) { W = w; NH = Math.max(5, Math.floor((w - 10) / 70)); FARM = null; }, modes: [['normal', 'Bình thường', 'Normal'], ['rush', 'Tăng tốc', 'Rush']],
  sub: (m) => (m === 'rush' ? T('Trứng rơi nhanh gấp rưỡi · chỉ 1 tim · điểm x2', 'Eggs fall 1.5× faster · 1 heart · double points') : T('Kéo giỏ hoặc dùng ← → · tránh bom 💣', 'Drag the basket or use ← → · avoid bombs 💣')),
  init: (mode, api) => ({ mode, x: W / 2, tx: W / 2, bw: 70 * (1 + api.perk('wide') * 0.1), eggs: [], score: 0, lives: mode === 'rush' ? 1 : 3 + api.perk('heart'), maxL: mode === 'rush' ? 1 : 3 + api.perk('heart'), mag: api.perk('magnet'), t: 0, next: 1, combo: 0, fever: 0, golds: 0, hens: Array.from({ length: NH }, () => ({ lay: 0, sq: 0 })), cracks: [], inv: 0 }),
  move(x, y, d, g) { g.tx = x; },
  down(x, y, g) { g.tx = x; },
  update(dt, g, api) { const k = api.held, sp = 310 * Math.sqrt(W / 360); g.t += dt; g.inv -= dt;
    if (k.has('ArrowLeft') || k.has('KeyA')) g.tx = g.x - sp * dt * 3; if (k.has('ArrowRight') || k.has('KeyD')) g.tx = g.x + sp * dt * 3;
    const dx = clamp(g.tx - g.x, -sp * 2 * dt, sp * 2 * dt); g.x = clamp(g.x + dx, g.bw / 2, W - g.bw / 2);
    const lvl = 1 + g.score / 60, fall = (g.mode === 'rush' ? 1.5 : 1) * Math.min(3.4, 0.9 + lvl * 0.13);
    g.next -= dt; if (g.next <= 0) { g.next = Math.max(0.24, 1.25 - lvl * 0.075) * (g.mode === 'rush' ? 0.75 : 1); const h = irand(0, NH - 1), r = Math.random();
      const kind = r < 0.1 + Math.min(0.12, lvl * 0.01) ? 'bomb' : r < 0.17 + Math.min(0.12, lvl * 0.01) ? 'gold' : r < 0.32 ? 'blue' : r < 0.335 && g.lives < g.maxL ? 'heart' : 'egg';
      g.hens[h].lay = 0.25; g.eggs.push({ x: henX(h), y: HENY + 22, vy: 60, kind, rot: 0, wob: rand(-1, 1) }); }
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
    ctx.drawImage(farm(), 0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 3; k++) { const cx = ((k * 150 + api.t * (6 + k * 2)) % (W + 120)) - 60, cy = 200 + k * 36; ctx.beginPath(); ctx.ellipse(cx, cy, 26, 8, 0, 0, 7); ctx.ellipse(cx - 10, cy - 5, 13, 8, 0, 0, 7); ctx.ellipse(cx + 9, cy - 6, 15, 9, 0, 0, 7); ctx.fill(); }
    if (g.fever > 0) { ctx.fillStyle = 'rgba(242,156,60,' + (0.12 + Math.sin(api.t * 10) * 0.05) + ')'; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = '#8a5d3b'; ctx.fillRect(0, HENY + 18, W, 9); ctx.fillStyle = '#b98a5a'; ctx.fillRect(0, HENY + 14, W, 6); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(0, HENY + 27, W, 3);
    // bóng đáp: vệt mờ trên cỏ báo trước chỗ trứng rơi
    for (const e of g.eggs) { if (e.done) continue; const k = clamp((e.y - HENY) / (BY - HENY), 0, 1); ctx.fillStyle = e.kind === 'bomb' ? 'rgba(53,45,92,' + (0.1 + k * 0.25) + ')' : 'rgba(60,110,60,' + (0.08 + k * 0.2) + ')'; ctx.beginPath(); ctx.ellipse(e.x, H - 22, 5 + k * 7, 2 + k * 2, 0, 0, 7); ctx.fill(); }
    g.hens.forEach((h, i) => { const x = henX(i), bob = Math.sin(api.t * 3 + i * 1.3) * 1.2, y = HENY - (h.lay > 0 ? 4 : 0) + bob;
      ctx.fillStyle = '#d9b26a'; ctx.beginPath(); ctx.ellipse(x, HENY + 14, 26, 7, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#b88a3e'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let q = -3; q <= 3; q++) { ctx.moveTo(x + q * 7 - 4, HENY + 10); ctx.lineTo(x + q * 7 + 4, HENY + 17); } ctx.stroke();
      const hb = ctx.createRadialGradient(x - 8, y - 8, 3, x, y, 26); hb.addColorStop(0, '#ffffff'); hb.addColorStop(1, '#efe6da'); ctx.fillStyle = hb; ctx.beginPath(); ctx.ellipse(x, y, 24, 20, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ece2d4'; ctx.beginPath(); ctx.ellipse(x - 6, y + 3, 11, 7, -0.3 + (h.lay > 0 ? -0.4 : Math.sin(api.t * 2 + i) * 0.08), 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 24, y - 2); ctx.lineTo(x - 32, y - 10); ctx.lineTo(x - 30, y + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x - 6, y - 22, 5, 0, 7); ctx.arc(x + 2, y - 24, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(x + 20, y - 6); ctx.lineTo(x + 30, y - 2); ctx.lineTo(x + 20, y + 2); ctx.fill();
      ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x + 10, y - 8, 2.6, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(x + 12, y + 1, 3.5, 0, 7); ctx.fill(); });
    for (const c of g.cracks) { ctx.globalAlpha = Math.min(1, c.t); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(c.x, H - 24, 14, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = c.c; ctx.beginPath(); ctx.ellipse(c.x - 12, H - 26, 7, 4, 0.4, 0, 7); ctx.ellipse(c.x + 12, H - 26, 7, 4, -0.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
    for (const e of g.eggs) { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot * 0.3);
      if (e.kind === 'bomb') { ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill(); ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(4, -10); ctx.quadraticCurveTo(10, -18, 6, -22); ctx.stroke(); ctx.fillStyle = (api.t * 8 | 0) % 2 ? '#f2c14e' : '#e8536f'; ctx.beginPath(); ctx.arc(6, -22, 3.5, 0, 7); ctx.fill(); }
      else if (e.kind === 'heart') { icon(ctx, 'heart', 0, 0, 11); }
      else { ctx.fillStyle = EGG[e.kind] || (EGG[e.kind] = eggGrad(ctx, KIND[e.kind][1])); ctx.strokeStyle = 'rgba(53,45,92,.22)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -13.5); ctx.bezierCurveTo(8, -13.5, 10.5, -2, 10.5, 3); ctx.bezierCurveTo(10.5, 10, 6, 13, 0, 13); ctx.bezierCurveTo(-6, 13, -10.5, 10, -10.5, 3); ctx.bezierCurveTo(-10.5, -2, -8, -13.5, 0, -13.5); ctx.fill(); ctx.stroke(); if (e.kind === 'gold') { ctx.strokeStyle = 'rgba(255,255,255,' + (0.4 + 0.4 * Math.sin(api.t * 9)) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(14, -12); ctx.lineTo(14, -6); ctx.moveTo(11, -9); ctx.lineTo(17, -9); ctx.stroke(); } if (e.kind === 'gold') { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(-3, -5, 3, 4, 0, 0, 7); ctx.fill(); } if (e.kind === 'blue') { ctx.fillStyle = '#7aa8de'; ctx.beginPath(); ctx.arc(3, 2, 2, 0, 7); ctx.arc(-3, -3, 1.5, 0, 7); ctx.fill(); } }
      ctx.restore(); }
    const bx = g.x, bw = g.bw; ctx.fillStyle = 'rgba(60,90,40,.25)'; ctx.beginPath(); ctx.ellipse(bx, BY + 30, bw / 2, 5, 0, 0, 7); ctx.fill(); ctx.globalAlpha = g.inv > 0 && (api.t * 12 | 0) % 2 ? 0.5 : 1; ctx.fillStyle = BASK || (BASK = (() => { const b = ctx.createLinearGradient(0, BY - 8, 0, BY + 26); b.addColorStop(0, '#dcae72'); b.addColorStop(1, '#a87a46'); return b; })()); ctx.beginPath(); ctx.moveTo(bx - bw / 2, BY - 8); ctx.lineTo(bx + bw / 2, BY - 8); ctx.lineTo(bx + bw / 2 - 10, BY + 26); ctx.lineTo(bx - bw / 2 + 10, BY + 26); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#a07444'; ctx.lineWidth = 2; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(bx - bw / 2 + 4, BY - 8 + k * 8.5); ctx.lineTo(bx + bw / 2 - 4, BY - 8 + k * 8.5); ctx.stroke(); } ctx.fillStyle = '#8a6440'; ctx.fillRect(bx - bw / 2 - 3, BY - 12, bw + 6, 6); ctx.globalAlpha = 1;
    text(ctx, String(g.score), W / 2, 170, 46, 'rgba(53,45,92,.18)', 'center', 900);
    icons(ctx, 'heart', Math.max(0, g.lives), g.maxL, 12, 26, 8); if (g.combo >= 5) text(ctx, T('Chuỗi ', 'Streak ') + g.combo + (g.fever > 0 ? T(' · SỐT x2', ' · FEVER x2') : ''), W - 12, 30, 14, g.fever > 0 ? '#e8536f' : '#6c58bf', 'right', 900);
  }
});
function over(g, api, title) { api.shake(6); api.end(g.score, { title, lines: [T('Trứng vàng: ', 'Golden eggs: ') + g.golds] }); }
