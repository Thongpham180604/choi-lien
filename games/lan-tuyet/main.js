// Lăn Cầu Tuyết – quả cầu tuyết lăn xuống dốc, lăn qua tuyết để to dần. To hơn vật cản thì nghiền nát nó, nhỏ hơn thì vỡ mất một mảng. Lăn được bao xa?
import { arcade, Hub, T, text, rand, irand, clamp } from './arcade.js';
const W = 360, H = 600, BY = 430;
const KIND = { tree: [18, '🌲', 3], rock: [13, '🪨', 2], man: [16, '⛄', 4], cabin: [42, '🏠', 15], flag: [9, '🚩', 1], pile: [0, '', 0], ski: [11, '⛷️', 5] };
arcade({
  perks: [['start', '❄️', 'Cầu khởi đầu', 'Head start', 'Bắt đầu với cầu tuyết to hơn', 'Start with a bigger snowball', 4, 40], ['grip', '🧤', 'Lái mượt', 'Smooth steering', 'Đánh lái nhanh hơn 10%', 'Steer 10% faster', 3, 50], ['armor', '🧊', 'Tuyết nén', 'Packed snow', 'Va chạm mất ít tuyết hơn', 'Lose less snow in crashes', 3, 70], ['magnet', '🌨️', 'Hút tuyết', 'Snow magnet', 'Đống tuyết cho thêm 25% kích thước', 'Snow piles give 25% more size', 3, 60]],
  coins: (s, g) => s / 12 + g.smashN / 2,
  goal: 120, W, H, modes: [['normal', 'Dốc tuyết', 'Snowy slope'], ['storm', 'Bão tuyết', 'Blizzard']],
  sub: (m) => (m === 'storm' ? T('Gió đẩy ngang · điểm ×1.5', 'Side winds · score ×1.5') : T('Kéo/← → để lái · lớn hơn vật cản thì nghiền nát', 'Drag/← → to steer · bigger than it? Smash it')),
  init: (mode, api) => ({ mode, x: W / 2, tx: W / 2, r: 16 + api.perk('start') * 2.5, d: 0, v: 160, obs: [], gen: 0, smashN: 0, score: 0, stun: 0, wind: 0, windT: 3, trail: [], fl: [], grip: 1 + api.perk('grip') * 0.1, armor: api.perk('armor'), mag: 1 + api.perk('magnet') * 0.25, big: 0, rot: 0 }),
  down(x, y, g) { g.tx = x; g.drag = true; }, move(x, y, d, g) { if (d) g.tx = x; }, up(x, y, g) { g.drag = false; },
  update(dt, g, api) { const k = api.held; let steer = 0; if (k.has('ArrowLeft') || k.has('KeyA')) steer -= 1; if (k.has('ArrowRight') || k.has('KeyD')) steer += 1; if (steer) { g.tx = clamp(g.x + steer * 120, 20, W - 20); }
    if (g.stun > 0) g.stun -= dt; const sp = 260 * g.grip * (g.stun > 0 ? 0.3 : 1); g.x += clamp(g.tx - g.x, -sp * dt, sp * dt);
    if (g.mode === 'storm') { g.windT -= dt; if (g.windT < 0) { g.windT = rand(2, 4); g.wind = rand(-1, 1) * 90; } g.x += g.wind * dt; }
    g.x = clamp(g.x, g.r, W - g.r);
    g.v = Math.min(520, 150 + g.r * 3.2 + g.d / 400); const dy = g.v * dt; g.d += dy; g.rot += dy / g.r; g.r += dt * 0.25; g.r = Math.min(g.r, 90);
    while (g.gen < g.d + H) { g.gen += rand(40, 90) * (1 - Math.min(0.45, g.d / 60000)); const roll = Math.random(), diff = Math.min(1, g.d / 30000);
      const kind = roll < (g.d < 4000 ? 0.45 : 0.3) ? 'pile' : roll < 0.55 ? 'tree' : roll < 0.7 ? 'rock' : roll < 0.8 ? 'man' : roll < 0.88 ? 'flag' : roll < 0.95 ? 'ski' : 'cabin';
      const sc = kind === 'pile' ? 1 : Math.min(1, 0.6 + g.d / 8000) + diff * 1.8 + (g.r > 30 ? (g.r - 30) / 40 : 0); g.obs.push({ k: kind, x: rand(20, W - 20), y: g.gen, s: KIND[kind][0] * sc * rand(0.85, 1.2), pr: rand(10, 22), vx: kind === 'ski' ? rand(-60, 60) : 0 }); }
    for (const o of g.obs) { if (o.vx) { o.x += o.vx * dt; if (o.x < 15 || o.x > W - 15) o.vx *= -1; } const sy = BY - (g.d - o.y); if (o.hit || Math.abs(sy - BY) > g.r + 50) continue;
      if (o.k === 'pile') { if (Math.hypot(o.x - g.x, sy - BY) < g.r + o.pr) { o.hit = true; g.r += o.pr * 0.09 * g.mag; api.P.burst(o.x, sy, '#fff', 8, 60, 0); Hub.sound.tone(700, 0.04, 'sine', 0.04); } continue; }
      if (Math.hypot(o.x - g.x, sy - BY) < g.r + o.s * 0.7) { o.hit = true;
        if (g.r > o.s * 1.08) { g.smashN++; const pts = Math.round(KIND[o.k][2] * (o.s / 10)); g.score += pts * (g.mode === 'storm' ? 1.5 : 1); g.r *= 0.985; api.P.burst(o.x, sy, o.k === 'tree' ? '#3d8a5a' : o.k === 'cabin' ? '#c97a4a' : '#9aa0b5', 14, 140, 200); api.shake(3); Hub.sound.tone(220, 0.08, 'square', 0.06); g.fl.push({ x: o.x, y: sy, s: '+' + pts, t: 0 }); if (g.smashN >= 100) Hub.unlock('smash'); if (o.k === 'cabin') Hub.unlock('cabin'); }
        else { const loss = (0.26 - g.armor * 0.05); g.r *= 1 - loss; g.stun = 0.6; api.shake(8); Hub.vibrate(40); api.P.burst(g.x, BY, '#fff', 24, 180, 200); Hub.sound.tone(120, 0.2, 'sawtooth', 0.08); g.fl.push({ x: g.x, y: BY - 30, s: T('Vỡ tuyết!', 'Splat!'), t: 0 }); } } }
    g.obs = g.obs.filter((o) => BY - (g.d - o.y) > -80); for (const f of g.fl) f.t += dt; g.fl = g.fl.filter((f) => f.t < 0.9);
    g.big = Math.max(g.big, g.r); if (g.r >= 60) Hub.unlock('big'); const m = g.d / 20; if (m >= 1000) Hub.unlock('d1000');
    g.total = Math.floor(m * (g.mode === 'storm' ? 1.5 : 1) + g.score);
    if (g.r < 6.5) api.end(g.total, { title: T('Cầu tuyết tan mất rồi!', 'Your snowball crumbled!'), lines: [T('Quãng đường: ', 'Distance: ') + Math.floor(m) + ' m', T('Nghiền nát: ', 'Smashed: ') + g.smashN, T('To nhất: ', 'Biggest: ') + Math.round(g.big)] }); },
  idle(dt, g) { g.rot += dt * 2; },
  draw(ctx, g, api) { ctx.fillStyle = '#f4f8ff'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(150,175,215,.25)'; ctx.lineWidth = 2; for (let k = 0; k < 14; k++) { const y = ((k * 53 + g.d * 1) % (H + 60)) - 30; ctx.beginPath(); ctx.moveTo((k * 97) % W, y); ctx.lineTo((k * 97) % W + 30, y + 6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(190,205,235,.5)'; ctx.beginPath(); ctx.moveTo(g.x - g.r * 0.8, BY); ctx.lineTo(g.x + g.r * 0.8, BY); ctx.lineTo(g.x + g.r * 0.5, H); ctx.lineTo(g.x - g.r * 0.5, H); ctx.fill();
    const list = g.obs.filter((o) => !o.hit).map((o) => ({ o, y: BY - (g.d - o.y) })).filter((q) => q.y > -60 && q.y < H + 60).sort((a, b) => a.y - b.y);
    for (const { o, y } of list) { if (o.k === 'pile') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(o.x, y, o.pr, o.pr * 0.55, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#d5e2f5'; ctx.lineWidth = 2; ctx.stroke(); continue; }
      const can = g.r > o.s * 1.08; ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.ellipse(o.x + 3, y + o.s * 0.5, o.s * 0.8, o.s * 0.3, 0, 0, 7); ctx.fill(); text(ctx, KIND[o.k][1], o.x, y + o.s * 0.45, o.s * 1.7, '#000', 'center', 400);
      if (!can) { ctx.strokeStyle = 'rgba(232,83,111,.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.x, y, o.s * 0.95, 0, 7); ctx.stroke(); } }
    ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(g.x + 4, BY + g.r * 0.85, g.r, g.r * 0.3, 0, 0, 7); ctx.fill();
    const gr = ctx.createRadialGradient(g.x - g.r * 0.35, BY - g.r * 0.4, g.r * 0.1, g.x, BY, g.r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, g.stun > 0 ? '#ffd5de' : '#cfdcf2'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(g.x, BY, g.r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(150,170,210,.45)'; for (let k = 0; k < 5; k++) { const a = g.rot + k * 1.3; const px = g.x + Math.cos(a) * g.r * 0.6, py = BY + Math.sin(a * 0.7) * g.r * 0.5; ctx.beginPath(); ctx.arc(px, py, g.r * 0.08, 0, 7); ctx.fill(); }
    for (const f of g.fl) text(ctx, f.s, f.x, f.y - f.t * 40, 13, '#352d5c', 'center', 900);
    if (g.mode === 'storm') { ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 40; k++) { const x = ((k * 71 + api.t * (g.wind * 2 + 30)) % W + W) % W, y = ((k * 113 + api.t * 200) % H); ctx.fillRect(x, y, 2, 2); } if (Math.abs(g.wind) > 20) text(ctx, (g.wind < 0 ? '◀◀ ' : '') + T('Gió', 'Wind') + (g.wind > 0 ? ' ▶▶' : ''), W / 2, 90, 13, '#4a8fe0', 'center', 900); }
    text(ctx, (g.total || 0) + '', W / 2, 44, 24, '#352d5c', 'center', 900); text(ctx, Math.floor(g.d / 20) + ' m · ⚪ ' + Math.round(g.r), W / 2, 66, 13, '#655e85', 'center', 800); }
});
