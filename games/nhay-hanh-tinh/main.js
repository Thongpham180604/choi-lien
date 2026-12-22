// Nhảy Hành Tinh – Bông bay vòng quanh hành tinh, chạm để phóng đi theo hướng đang bay. Đáp xuống hành tinh kế tiếp, nhặt sao, né lỗ đen. Bay được bao xa giữa vũ trụ?
import { arcade, Hub, T, text, rand, irand, clamp, bong } from './arcade.js';
import { layer } from './kit.js';
let W = 360; const H = 600;
function nebula(c, W, H) { c.fillStyle = '#141230'; c.fillRect(0, 0, W, H);
  for (const [x, y, r, col] of [[70, 140, 160, 'rgba(123,104,200,.22)'], [300, 380, 190, 'rgba(232,83,111,.12)'], [120, 520, 150, 'rgba(90,216,208,.10)']]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  c.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 90; k++) { c.beginPath(); c.arc((k * 73.3) % W, (k * 151.7) % H, k % 9 ? 0.6 : 1.1, 0, 7); c.fill(); } }
const PC = ['#f6a6c5', '#9fc7f0', '#b6e3b0', '#ffd89a', '#c4b7f0', '#ffb3a1', '#9fe0d8'];
function addPlanet(g) { const last = g.ps[g.ps.length - 1], lvl = Math.min(1, g.count / 120); const r = rand(22, 42) * (1 - lvl * 0.3); const gap = rand(150, 210) + lvl * 60;
  const p = { x: clamp(last.x + rand(-150, 150), 50, W - 50), y: last.y - gap, r, c: PC[irand(0, PC.length - 1)], spin: (Math.random() < 0.5 ? -1 : 1) * rand(1.6, 2.4) * (1 + lvl * 0.6) * g.slow, mv: (g.mode === 'chaos' || lvl > 0.3) && Math.random() < 0.2 + lvl * 0.4 ? rand(30, 80) : 0, ph: rand(0, 6), bx: 0, ring: Math.random() < 0.3 };
  p.bx = p.x; g.ps.push(p); g.count++; if (Math.random() < 0.6) { const n = irand(2, 4), a0 = rand(0, 6); for (let i = 0; i < n; i++) g.stars.push({ x: (last.x + p.x) / 2 + Math.cos(a0) * i * 16, y: (last.y + p.y) / 2 + Math.sin(a0) * i * 16 }); }
  if (g.count > 15 && Math.random() < 0.12 + lvl * 0.25) g.holes.push({ x: rand(40, W - 40), y: p.y + gap * rand(0.35, 0.65), r: rand(14, 22) }); }
arcade({
  wide: 900, resize(w) { W = w; }, /* [w20] sân rộng theo màn hình */
  perks: [['reach', '🧲', 'Trọng lực mạnh', 'Strong gravity', 'Bán kính hút hành tinh +8%', 'Planet catch radius +8%', 3, 40], ['slow', '🐢', 'Quay chậm', 'Slow orbit', 'Quay quanh hành tinh chậm hơn 6%', 'Orbit 6% slower', 3, 50], ['shield', '🛡️', 'Khiên năng lượng', 'Energy shield', 'Lạc ra ngoài thì được kéo về 1 lần', 'Rescued once when lost in space', 2, 150], ['star', '⭐', 'Sao sáng', 'Bright stars', 'Mỗi ngôi sao +1 điểm', '+1 point per star', 3, 40]],
  coins: (s, g) => s / 6 + g.starN / 3,
  goal: 20, W, H, modes: [['normal', 'Bình thường', 'Normal'], ['chaos', 'Hỗn loạn', 'Chaos']],
  sub: (m) => (m === 'chaos' ? T('Hành tinh di chuyển · điểm ×1.5', 'Moving planets · score ×1.5') : T('Chạm để phóng ra khỏi quỹ đạo', 'Tap to launch out of orbit')),
  init: (mode, api) => { const g = { mode, ps: [], stars: [], holes: [], count: 0, cur: null, ang: Math.PI / 2, x: 0, y: 0, vx: 0, vy: 0, fly: false, cam: 0, score: 0, starN: 0, reach: 1 + api.perk('reach') * 0.08, slow: 1 - api.perk('slow') * 0.06, shield: api.perk('shield'), starV: 1 + api.perk('star'), trail: [], last: null, total: 0, combo: 0 };
    g.ps.push({ x: W / 2, y: 420, r: 40, c: PC[0], spin: 1.8 * g.slow, mv: 0, ph: 0, bx: W / 2 }); g.cur = g.ps[0]; for (let i = 0; i < 6; i++) addPlanet(g); return g; },
  down(x, y, g, api) { launch(g, api); }, key(c, g, api) { if (c === 'Space' || c === 'ArrowUp' || c === 'Enter') launch(g, api); },
  update(dt, g, api) { for (const p of g.ps) if (p.mv) { p.ph += dt * 1.2; p.x = clamp(p.bx + Math.sin(p.ph) * p.mv, p.r + 6, W - p.r - 6); }
    if (!g.fly) { const p = g.cur; g.ang += p.spin * dt; const R = p.r + 14; g.x = p.x + Math.cos(g.ang) * R; g.y = p.y + Math.sin(g.ang) * R; }
    else { g.x += g.vx * dt; g.y += g.vy * dt; g.trail.push([g.x, g.y]); if (g.trail.length > 24) g.trail.shift();
      for (const p of g.ps) { if (p === g.last) continue; const d = Math.hypot(g.x - p.x, g.y - p.y); if (d < (p.r + 14) * g.reach + 4) { land(g, p, api); break; } }
      for (const h of g.holes) { const d = Math.hypot(g.x - h.x, g.y - h.y); if (d < h.r * 3.2) { g.vx += (h.x - g.x) / d * 260 * dt; g.vy += (h.y - g.y) / d * 260 * dt; } if (d < h.r * 0.8) return die(g, api, T('Bị lỗ đen nuốt mất!', 'Swallowed by a black hole!')); }
      if (g.x < -30 || g.x > W + 30 || g.y > g.cam + H + 40 || g.y < g.cam - 140) { if (g.shield > 0) { g.shield--; g.fly = false; g.cur = g.last; g.ang = Math.atan2(g.y - g.cur.y, g.x - g.cur.x); Hub.toast(T('Khiên kéo bạn về!', 'Shield pulled you back!')); Hub.sound.play('bonus'); } else return die(g, api, T('Lạc vào vũ trụ!', 'Lost in space!')); } }
    for (const s of g.stars) if (!s.got && Math.hypot(s.x - g.x, s.y - g.y) < 18) { s.got = true; g.starN++; g.score += g.starV; api.P.burst(s.x, s.y - g.cam, '#ffe9a8', 6, 60, 0); Hub.sound.tone(1100, 0.04, 'triangle', 0.05); if (g.starN >= 100) Hub.unlock('star100'); }
    const target = (g.fly ? g.y : g.cur.y) - H * 0.68; g.cam += (target - g.cam) * Math.min(1, dt * 3);
    while (g.ps[g.ps.length - 1].y > g.cam - 300) addPlanet(g); g.ps = g.ps.filter((p) => p.y < g.cam + H + 120 || p === g.cur || p === g.last); g.stars = g.stars.filter((s) => s.y < g.cam + H + 40 && !s.got); g.holes = g.holes.filter((h) => h.y < g.cam + H + 60);
    g.total = Math.floor(g.score * (g.mode === 'chaos' ? 1.5 : 1)); },
  idle(dt, g) { g.ang += g.cur.spin * dt; const R = g.cur.r + 14; g.x = g.cur.x + Math.cos(g.ang) * R; g.y = g.cur.y + Math.sin(g.ang) * R; g.cam = g.cur.y - H * 0.68; },
  draw(ctx, g, api) { layer(ctx, W, H, nebula, 'neb'); const cam = g.cam;
    for (let k = 0; k < 70; k++) { const y = ((k * 137 - cam * 0.3) % H + H) % H; ctx.fillStyle = k % 7 ? 'rgba(255,255,255,.5)' : '#ffe9a8'; ctx.fillRect((k * 89) % W, y, k % 5 ? 1.5 : 2.5, k % 5 ? 1.5 : 2.5); }
    for (const h of g.holes) { const y = h.y - cam; const gr = ctx.createRadialGradient(h.x, y, 1, h.x, y, h.r * 3.2); gr.addColorStop(0, '#000'); gr.addColorStop(0.3, 'rgba(120,80,200,.55)'); gr.addColorStop(1, 'rgba(120,80,200,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(h.x, y, h.r * 3.2, 0, 7); ctx.fill(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(h.x, y, h.r * 0.8, 0, 7); ctx.fill(); }
    for (const p of g.ps) { const y = p.y - cam; if (y < -80 || y > H + 80) continue; ctx.strokeStyle = p === g.cur ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.08)'; ctx.lineWidth = 1; ctx.setLineDash(p === g.cur ? [3, 5] : []); ctx.beginPath(); ctx.arc(p.x, y, (p.r + 14) * g.reach, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      if (p.ring) { ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, y, p.r * 1.5, p.r * 0.35, -0.3, Math.PI, 2 * Math.PI); ctx.stroke(); }
      ctx.fillStyle = p.c; ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.arc(p.x, y, p.r + 7, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      if (!p.gr) { p.gr = ctx.createRadialGradient(-p.r * 0.35, -p.r * 0.35, p.r * 0.1, 0, 0, p.r); p.gr.addColorStop(0, '#fff'); p.gr.addColorStop(0.3, p.c); p.gr.addColorStop(1, p.c); }
      ctx.save(); ctx.translate(p.x, y); ctx.fillStyle = p.gr; ctx.beginPath(); ctx.arc(0, 0, p.r, 0, 7); ctx.fill(); ctx.restore();
      ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.arc(p.x + p.r * 0.3, y + p.r * 0.2, p.r * 0.22, 0, 7); ctx.arc(p.x - p.r * 0.35, y + p.r * 0.45, p.r * 0.12, 0, 7); ctx.arc(p.x + p.r * 0.05, y - p.r * 0.45, p.r * 0.09, 0, 7); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(p.x, y, p.r, 0, 7); ctx.clip(); ctx.fillStyle = 'rgba(23,21,47,.26)'; ctx.beginPath(); ctx.rect(p.x - p.r, y - p.r, p.r * 2, p.r * 2); ctx.arc(p.x - p.r * 0.28, y - p.r * 0.28, p.r * 1.02, 0, 7); ctx.fill('evenodd'); ctx.restore();
      if (p.ring) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, y, p.r * 1.5, p.r * 0.35, -0.3, 0, Math.PI); ctx.stroke(); }
      if (p.visited) { ctx.fillStyle = '#fff'; ctx.fillRect(p.x - 1, y - p.r - 14, 2, 14); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.moveTo(p.x + 1, y - p.r - 14); ctx.lineTo(p.x + 10, y - p.r - 10.5); ctx.lineTo(p.x + 1, y - p.r - 7); ctx.fill(); } }
    for (const s of g.stars) { const y = s.y - cam; ctx.fillStyle = '#ffd166'; ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 3.5 : 8, a = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(s.x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.fill(); }
    if (g.fly) { const n = g.trail.length; ctx.lineCap = 'round'; for (let i = 1; i < n; i++) { ctx.strokeStyle = 'rgba(196,183,240,' + (0.65 * i / n) + ')'; ctx.lineWidth = 1 + 4 * i / n; ctx.beginPath(); ctx.moveTo(g.trail[i - 1][0], g.trail[i - 1][1] - cam); ctx.lineTo(g.trail[i][0], g.trail[i][1] - cam); ctx.stroke(); } ctx.lineCap = 'butt'; }
    else { const tx = -Math.sin(g.ang) * Math.sign(g.cur.spin), ty = Math.cos(g.ang) * Math.sign(g.cur.spin); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g.x, g.y - cam); ctx.lineTo(g.x + tx * 70, g.y - cam + ty * 70); ctx.stroke(); ctx.setLineDash([]); }
    bong(ctx, g.x, g.y - cam, 12, { rot: g.fly ? Math.atan2(g.vy, g.vx) + Math.PI / 2 : g.ang + Math.PI / 2 });
    text(ctx, String(g.total), W / 2, 46, 26, '#fff', 'center', 900); text(ctx, '★ ' + g.starN + (g.shield ? T('   khiên ', '   shield ') + g.shield : ''), W / 2, 68, 13, '#ffe9a8', 'center', 800); }
});
function launch(g, api) { if (g.fly) return; const s = Math.sign(g.cur.spin), sp = 430; g.vx = -Math.sin(g.ang) * s * sp; g.vy = Math.cos(g.ang) * s * sp; g.fly = true; g.last = g.cur; g.trail = []; Hub.sound.tone(520, 0.06, 'sine', 0.07); }
function land(g, p, api) { g.fly = false; g.cur = p; g.ang = Math.atan2(g.y - p.y, g.x - p.x); const fresh = !p.visited; p.visited = true; if (fresh) { g.combo = p.y < g.last.y ? g.combo + 1 : 0; g.score += 1 + (g.combo >= 5 ? 1 : 0); api.P.burst(g.x, g.y - g.cam, p.c, 10, 90, 0); Hub.sound.tone(660 + Math.min(g.combo, 10) * 30, 0.08, 'triangle', 0.08); const n = g.ps.filter((q) => q.visited).length; }
  g.visits = (g.visits || 0) + (fresh ? 1 : 0); if (g.visits >= 50) Hub.unlock('p50'); if (g.visits >= 150) Hub.unlock('p150'); }
function die(g, api, why) { api.shake(8); Hub.vibrate(60); Hub.sound.tone(150, 0.3, 'sawtooth', 0.08); api.end(g.total, { title: why, lines: [T('Hành tinh đã ghé: ', 'Planets visited: ') + (g.visits || 0), '⭐ ' + g.starN] }); }
