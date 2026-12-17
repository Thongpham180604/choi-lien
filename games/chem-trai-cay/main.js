// Chém Trái Cây – vuốt để chém trái cây bay lên. Chém nhiều quả một nhát được thưởng combo. Đừng chạm bom!
import { arcade, Hub, T, text, rand, pick, EMOJI } from './arcade.js';
const W = 360, H = 600, G = 520;
const FR = [['🍉', '#e8536f'], ['🍊', '#f29c3c'], ['🍎', '#e8536f'], ['🍋', '#f2c14e'], ['🍇', '#7b68c8'], ['🍑', '#f6a6c5'], ['🥝', '#3fb47a'], ['🍍', '#f2c14e'], ['🥭', '#f29c3c']];
function launch(g, n) {
  for (let k = 0; k < n; k++) { const x = rand(50, W - 50), bomb = g.mode === 'classic' ? Math.random() < Math.min(0.22, 0.06 + g.el * 0.002) : Math.random() < 0.12;
    const f = bomb ? ['💣', '#352d5c'] : Math.random() < 0.04 ? ['🌟', '#f2c14e'] : pick(FR);
    g.f.push({ x, y: H + 30, vx: (W / 2 - x) * rand(0.2, 0.7), vy: -rand(560, 700), r: 26, e: f[0], c: f[1], bomb, rot: rand(-3, 3), a: 0, cut: false }); }
}
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
arcade({
  perks: [['life', '❤️', 'Thêm mạng', 'Extra life', '+1 mạng (cổ điển)', '+1 life (classic)', 2, 100], ['time', '⏱', 'Thêm giờ', 'Extra time', '+5 giây (chế độ 60 giây)', '+5 s (timed mode)', 3, 60], ['guard', '🧯', 'Gỡ bom', 'Defuser', 'Bom đầu tiên không nổ', 'Your first bomb fizzles', 2, 150]],
  coins: (score) => score / 5,
  W, H, modes: [['classic', 'Cổ điển', 'Classic'], ['time', '60 giây', '60 seconds']],
  sub: (m) => (m === 'classic' ? T('Vuốt để chém · rơi 3 quả hoặc chém bom là thua', 'Swipe to slice · drop 3 or hit a bomb and it\'s over') : T('Vuốt để chém thật nhiều trong 60 giây · bom trừ điểm', 'Slice as many as you can in 60 s · bombs cost points')),
  init(mode, api) { return { mode, maxL: 3 + api.perk('life'), guard: api.perk('guard'), f: [], half: [], trail: [], score: 0, lives: 3 + api.perk('life'), el: 0, time: 60 + api.perk('time') * 5, wave: 0.8, last: null, swipeCut: 0, best: 0 }; },
  update(dt, g, api) {
    g.el += dt; g.wave -= dt; if (g.mode === 'time') g.time -= dt;
    if (g.wave <= 0) { launch(g, 1 + Math.floor(Math.random() * Math.min(5, 1 + g.el / 15))); g.wave = Math.max(0.7, 1.7 - g.el * 0.012); }
    for (const f of g.f) { f.vy += G * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.rot * dt; }
    for (const h of g.half) { h.vy += G * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.a += h.rot * dt; }
    g.half = g.half.filter((h) => h.y < H + 60);
    for (const f of g.f) if (!f.cut && f.vy > 0 && f.y > H + 40) { f.cut = true; if (!f.bomb && g.mode === 'classic') { g.lives--; Hub.sound.tone(200, 0.15, 'sawtooth', 0.08); api.shake(4); } }
    g.f = g.f.filter((f) => !f.cut);
    const now = api.t; g.trail = g.trail.filter((p) => now - p.t < 0.18);
    if ((g.mode === 'classic' && g.lives <= 0) || (g.mode === 'time' && g.time <= 0)) finish(g, api);
  },
  down(x, y, g, api) { g.last = [x, y]; g.swipeCut = 0; },
  move(x, y, d, g, api) {
    if (!d || api.state !== 'run' || !g.last) return; const [ax, ay] = g.last; g.last = [x, y]; g.trail.push({ x, y, t: api.t });
    for (const f of g.f) if (!f.cut && segDist(f.x, f.y, ax, ay, x, y) < f.r) { f.cut = true;
      if (f.bomb) { api.P.burst(f.x, f.y, '#f29c3c', 30, 260, 100); api.shake(12); Hub.vibrate(120); if (g.mode === 'classic') { if (g.guard > 0) { g.guard--; Hub.toast(T('🧯 Bom đã được gỡ!', '🧯 Bomb defused!')); continue; } g.lives = 0; return finish(g, api, true); } g.score = Math.max(0, g.score - 10); api.P.text(f.x, f.y - 20, '-10', '#e8536f'); continue; }
      const ang = Math.atan2(y - ay, x - ax); g.swipeCut++; const pts = f.e === '🌟' ? 10 : 1; g.score += pts;
      for (const s of [-1, 1]) g.half.push({ x: f.x, y: f.y, vx: f.vx * 0.5 + Math.cos(ang + s * 1.57) * 80, vy: f.vy * 0.4 + Math.sin(ang + s * 1.57) * 80, e: f.e, a: ang, rot: s * 4, side: s });
      api.P.burst(f.x, f.y, f.c, 14, 150, 400); Hub.sound.tone(520 + g.swipeCut * 70, 0.05, 'triangle', 0.12);
      if (g.swipeCut >= 3) { const b = g.swipeCut; g.score += 1; api.P.text(f.x, f.y - 30, T('Combo ', 'Combo ') + b + '!', '#e8862a'); if (b >= 5) Hub.unlock('combo5'); } }
  },
  up(x, y, g) { g.last = null; g.swipeCut = 0; },
  draw(ctx, g, api) {
    const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#6d4c8f'); gr.addColorStop(1, '#3d2c58'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 7; i++) ctx.fillRect(i * 56 + 8, 0, 4, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const h of g.half) { ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a); ctx.beginPath(); ctx.rect(h.side < 0 ? -30 : 0, -30, 30, 60); ctx.clip(); ctx.font = '48px ' + EMOJI; ctx.fillText(h.e, 0, 2); ctx.restore(); }
    for (const f of g.f) { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.font = '48px ' + EMOJI; ctx.fillText(f.e, 0, 2); ctx.restore(); }
    ctx.textBaseline = 'alphabetic';
    if (g.trail.length > 1) { ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (let i = 1; i < g.trail.length; i++) { const a = g.trail[i - 1], b = g.trail[i]; ctx.lineWidth = 2 + i * 0.8; ctx.globalAlpha = i / g.trail.length; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } ctx.globalAlpha = 1; }
    text(ctx, String(g.score), 20, 50, 34, '#fff', 'left', 900);
    if (g.mode === 'classic') for (let k = 0; k < g.maxL; k++) text(ctx, k < g.maxL - g.lives ? '✖' : '✕', W - 24 - k * 26, 44, 22, k < g.maxL - g.lives ? '#e8536f' : 'rgba(255,255,255,.35)', 'center', 900);
    else text(ctx, Math.ceil(Math.max(0, g.time)) + 's', W - 20, 48, 24, g.time < 10 ? '#f6a6c5' : '#fff', 'right', 900);
  }
});
function finish(g, api, bomb) { if (api.state !== 'run') return; if (g.score >= 100) Hub.unlock('s100'); if (g.score >= 250) Hub.unlock('s250'); api.end(g.score, { title: bomb ? T('Bùm! Trúng bom', 'Boom! A bomb') : g.mode === 'time' ? T('Hết giờ!', 'Time\'s up!') : T('Rơi mất 3 quả', 'Dropped three'), lines: [T('Điểm: ', 'Score: ') + g.score] }); }
