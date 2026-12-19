// Đập Chuột Chũi – 60 giây đập chuột trồi lên từ hang. Chuột vàng nhiều điểm, chuột đội mũ phải đập 2 lần, tránh bom và bạn Bông!
import { arcade, Hub, T, text, panel, bong, rand, pick } from './arcade.js';
const W = 360, H = 600, HOLES = [], TIME = 60;
for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) HOLES.push({ x: 70 + c * 110, y: 200 + r * 130 });
const KIND = { mole: { p: 10 }, gold: { p: 30 }, helm: { p: 25, hp: 2 }, bomb: { p: -20 }, friend: { p: -10 } };
function spawn(g) {
  const free = g.h.map((h, i) => i).filter((i) => !g.h[i].k); if (!free.length) return;
  const i = pick(free), el = TIME - g.time, r = Math.random();
  const k = r < (0.08 + el * 0.002) * g.safe ? 'bomb' : r < 0.16 + el * 0.002 ? 'friend' : r < 0.26 + (g.goldP || 0) ? 'gold' : r < 0.4 ? 'helm' : 'mole';
  const life = Math.max(0.55, 1.5 - el * 0.014) * (k === 'gold' ? 0.6 : 1);
  g.h[i] = { k, t: 0, life, hp: KIND[k].hp || 1, hit: 0 };
}
function whack(g, api, i) {
  const h = g.h[i], o = HOLES[i]; g.hammer = { x: o.x, y: o.y - 20, t: 0.15 };
  if (!h.k || h.hit || h.t > h.life + 0.25) { g.combo = 0; Hub.sound.tone(160, 0.05, 'square', 0.05); return; }
  if (h.k === 'helm' && h.hp > 1) { h.hp--; Hub.sound.tone(900, 0.04, 'square', 0.08); api.P.burst(o.x, o.y - 30, '#9aa0b5', 6, 90, 200); return; }
  h.hit = 0.35; const base = KIND[h.k].p;
  if (base < 0) { g.score = Math.max(0, g.score + base); g.combo = 0; api.shake(8); Hub.vibrate(60); Hub.sound.play('lose'); api.P.text(o.x, o.y - 50, base + '', '#e8536f'); if (h.k === 'bomb') { g.time = Math.max(0, g.time - 3); api.P.burst(o.x, o.y - 30, '#f29c3c', 24, 200, 100); } return; }
  g.combo++; if (g.combo % 15 === 0) { g.fever = 6; Hub.sound.play('bonus'); api.P.text(W / 2, 150, T('SỐT ĐẬP! ×2', 'FEVER! ×2'), '#e8862a'); } const mult = (1 + Math.min(4, Math.floor(g.combo / 5))) * (g.fever > 0 ? 2 : 1), pts = base * mult; g.score += pts; g.hits++;
  if (h.k === 'gold') { g.gold++; if (g.gold >= 10) Hub.unlock('gold10'); }
  if (g.combo >= 20) Hub.unlock('combo20');
  api.P.burst(o.x, o.y - 30, h.k === 'gold' ? '#f2c14e' : '#b98a5a', 10, 120, 300); api.P.text(o.x, o.y - 60, '+' + pts, mult > 1 ? '#e8862a' : '#352d5c');
  Hub.sound.tone(500 + Math.min(10, g.combo) * 40, 0.06, 'triangle', 0.12); Hub.vibrate(10);
}
function mole(ctx, x, y, k, hp, hit) {
  const c = k === 'gold' ? '#f2c14e' : '#a8774f';
  if (k === 'bomb') { ctx.fillStyle = '#3d3560'; ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 14, y - 20); ctx.quadraticCurveTo(x + 24, y - 36, x + 34, y - 30); ctx.stroke(); ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.arc(x + 34, y - 30, 5 + Math.random() * 2, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.arc(x - 9, y - 9, 7, 0, 7); ctx.fill(); ctx.globalAlpha = 1; return; }
  if (k === 'friend') { bong(ctx, x, y, 26); return; }
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y + 6, 28, 34, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f3dcc0'; ctx.beginPath(); ctx.ellipse(x, y + 12, 15, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x, y + 4, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; if (hit) { ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2.5; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 10 - 4, y - 12); ctx.lineTo(x + s * 10 + 4, y - 4); ctx.moveTo(x + s * 10 + 4, y - 12); ctx.lineTo(x + s * 10 - 4, y - 4); ctx.stroke(); } } else { ctx.beginPath(); ctx.arc(x - 10, y - 8, 3.5, 0, 7); ctx.arc(x + 10, y - 8, 3.5, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.fillRect(x - 4, y + 16, 3.5, 5); ctx.fillRect(x + 0.5, y + 16, 3.5, 5);
  if (k === 'helm' && hp > 1) { ctx.fillStyle = '#9aa0b5'; ctx.beginPath(); ctx.ellipse(x, y - 18, 28, 18, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#c3c8d8'; ctx.fillRect(x - 30, y - 20, 60, 5); }
  if (k === 'gold') { ctx.fillStyle = '#fff6b0'; ctx.font = '16px sans-serif'; ctx.fillText('✦', x + 20, y - 26); }
}
arcade({
  W, H,
  perks: [['time', '⏱', 'Thêm giờ', 'Extra time', '+5 giây mỗi ván', '+5 s per game', 3, 60], ['gold', '✨', 'Hang vàng', 'Gold rush', 'Chuột vàng xuất hiện nhiều hơn', 'More golden moles', 3, 70], ['safe', '🛡️', 'Mũ bảo hộ', 'Hard hat', 'Bom bớt xuất hiện', 'Fewer bombs', 3, 60]],
  coins: (score) => score / 15,
  sub: () => T('Đập chuột, tránh bom 💣 và bạn Bông ☁️', 'Whack moles, avoid bombs 💣 and Bông ☁️'),
  init(mode, api) { return { goldP: api.perk('gold') * 0.04, safe: 1 - api.perk('safe') * 0.2, h: HOLES.map(() => ({ k: null })), time: TIME + api.perk('time') * 5, score: 0, combo: 0, hits: 0, gold: 0, next: 0.6, hammer: null }; },
  update(dt, g, api) {
    g.time -= dt; g.next -= dt; g.fever = Math.max(0, (g.fever || 0) - dt);
    if (g.next <= 0) { spawn(g); if (TIME - g.time > 20 && Math.random() < 0.35) spawn(g); g.next = Math.max(0.3, 0.85 - (TIME - g.time) * 0.009); }
    for (const h of g.h) if (h.k) { h.t += dt; if (h.hit) { h.hit -= dt; if (h.hit <= 0) h.k = null; } else if (h.t > h.life + 0.5) { if (h.k === 'mole' || h.k === 'gold' || h.k === 'helm') g.combo = 0; h.k = null; } }
    if (g.hammer) { g.hammer.t -= dt; if (g.hammer.t <= 0) g.hammer = null; }
    if (g.time <= 0) { g.time = 0; if (g.score >= 500) Hub.unlock('s500'); if (g.score >= 1000) Hub.unlock('s1000'); api.end(g.score, { title: T('Hết giờ!', 'Time\'s up!'), lines: [T('Đập trúng ', 'Hits: ') + g.hits] }); }
  },
  down(x, y, g, api) { let bi = -1, bd = 1e9; HOLES.forEach((o, i) => { const d = Math.hypot(x - o.x, y - (o.y - 20)); if (d < bd) { bd = d; bi = i; } }); if (bd < 62) whack(g, api, bi); },
  key(c, g, api) { const m = { Numpad7: 0, Numpad8: 1, Numpad9: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad1: 6, Numpad2: 7, Numpad3: 8, KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5, KeyZ: 6, KeyX: 7, KeyC: 8 }; if (c in m) whack(g, api, m[c]); },
  draw(ctx, g, api) {
    const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#bfe6ff'); gr.addColorStop(0.25, '#e8f6ff'); gr.addColorStop(0.26, '#9ed8a8'); gr.addColorStop(1, '#7cc48a'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    text(ctx, String(g.score), W / 2, 60, 38, '#352d5c', 'center', 900);
    panel(ctx, 20, 88, W - 40, 12, 6, 'rgba(255,255,255,.6)'); panel(ctx, 20, 88, (W - 40) * g.time / TIME, 12, 6, g.time < 10 ? '#e8536f' : '#7b68c8');
    if (g.fever > 0) { ctx.fillStyle = 'rgba(255,200,60,' + (0.16 + Math.sin(api.t * 10) * 0.06) + ')'; ctx.fillRect(0, 0, W, H); text(ctx, T('SỐT ĐẬP ×2 · ', 'FEVER ×2 · ') + g.fever.toFixed(1) + 's', W / 2, 146, 14, '#c0581a', 'center', 900); }
    if (g.combo >= 5) text(ctx, '×' + (1 + Math.min(4, Math.floor(g.combo / 5))) * (g.fever > 0 ? 2 : 1) + T(' combo ', ' combo ') + g.combo, W / 2, 124, 15, '#e8862a', 'center', 900);
    HOLES.forEach((o, i) => { const h = g.h[i];
      ctx.fillStyle = '#5d3f2a'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 44, 16, 0, 0, 7); ctx.fill();
      if (h.k) { const up = h.hit ? Math.max(0, h.hit / 0.35) : Math.min(1, h.t / 0.12) * (h.t > h.life ? Math.max(0, 1 - (h.t - h.life) / 0.25) : 1);
        ctx.save(); ctx.beginPath(); ctx.rect(o.x - 50, o.y - 90, 100, 90); ctx.clip(); mole(ctx, o.x, o.y + 40 - up * 62, h.k, h.hp, h.hit > 0); ctx.restore(); }
      ctx.fillStyle = '#8bd096'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 6, 48, 13, 0, 0, Math.PI); ctx.fill(); });
    if (g.hammer) { const hm = g.hammer, a = hm.t / 0.15; ctx.save(); ctx.translate(hm.x + 30, hm.y - 30); ctx.rotate(-0.9 * a); ctx.fillStyle = '#b98a5a'; ctx.fillRect(-4, -4, 8, 50); ctx.fillStyle = '#7b68c8'; ctx.beginPath(); ctx.roundRect(-22, -20, 44, 24, 8); ctx.fill(); ctx.restore(); }
  }
});
