// Chém Trái Cây – vuốt để chém trái cây bay lên. Chém nhiều quả một nhát được thưởng combo. Đừng chạm bom!
import { arcade, Hub, T, text, rand, pick, star } from './arcade.js';
import { cached } from './view.js';
let W = 360, H = 600; const G = 520;
// Trái cây vẽ tay: [vỏ, vỏ tối, ruột, viền ruột, hạt, màu nước bắn, bán kính, kiểu]
const FR = [['#3aa35c', '#1f7a40', '#ff5470', '#e9f9d2', '#2b2148', '#e8536f', 32, 'melon'], ['#f7931e', '#d9730a', '#ffb347', '#fff1d0', null, '#f29c3c', 25, 'citrus'], ['#e23b4f', '#b02238', '#fff4d6', '#fffaf0', '#6b3d1f', '#f3c38a', 25, 'apple'],
  ['#f9d423', '#e0b100', '#fff59d', '#fffbe0', null, '#f2d94e', 23, 'lemon'], ['#7b4bc4', '#5a2f9e', '#e2c8ff', '#f4ebff', '#5a2f9e', '#a17be8', 22, 'plum'], ['#ffa184', '#f07a63', '#ffd3a8', '#fff0de', '#a8552a', '#ffb18f', 25, 'peach'],
  ['#9b7442', '#76552c', '#8fd649', '#f4ffd8', '#1e2a12', '#7fcf3a', 22, 'kiwi'], ['#ffb627', '#f08c00', '#ffd447', '#fff3b8', null, '#ffc62e', 26, 'mango']];
function drawFruit(ctx, f, half) { const [pe, pd, fl, rim, sd, , r, k] = f.k, ry = k === 'lemon' || k === 'mango' ? r * 0.8 : r;
  if (f.bomb) { ctx.fillStyle = 'rgba(255,80,60,' + (0.25 + Math.sin(performance.now() / 90) * 0.15) + ')'; ctx.beginPath(); ctx.arc(0, 0, r + 9, 0, 7); ctx.fill(); const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 2, 0, 0, r); g.addColorStop(0, '#5b5480'); g.addColorStop(1, '#17132b'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.fillStyle = '#2b2148'; ctx.fillRect(-6, -r - 6, 12, 8); ctx.strokeStyle = '#c8a26a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -r - 6); ctx.quadraticCurveTo(8, -r - 18, 16, -r - 14); ctx.stroke(); ctx.fillStyle = Math.random() < 0.5 ? '#fff6b0' : '#f29c3c'; ctx.beginPath(); ctx.arc(16, -r - 14, 4 + Math.random() * 3, 0, 7); ctx.fill(); ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(8, 8); ctx.moveTo(8, -8); ctx.lineTo(-8, 8); ctx.stroke(); return; }
  if (f.gold) { ctx.fillStyle = 'rgba(255,230,120,.35)'; ctx.beginPath(); ctx.arc(0, 0, r + 10 + Math.sin(performance.now() / 120) * 3, 0, 7); ctx.fill(); star(ctx, 0, 0, r, '#ffd84a', '#e0a400'); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.25, r * 0.16, 0, 7); ctx.fill(); return; }
  const g = ctx.createRadialGradient(-r * 0.35, -ry * 0.4, r * 0.1, 0, 0, r * 1.1); g.addColorStop(0, pe); g.addColorStop(1, pd);
  if (half) { // nửa quả: vỏ phía dưới + mặt cắt lộ ruột ở mép
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, ry, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = rim; ctx.beginPath(); ctx.ellipse(0, 0, r, ry * 0.42, 0, 0, 7); ctx.fill();
    ctx.fillStyle = fl; ctx.beginPath(); ctx.ellipse(0, 0, r * (k === 'melon' ? 0.84 : 0.9), ry * 0.34, 0, 0, 7); ctx.fill();
    if (sd) { ctx.fillStyle = sd; if (k === 'kiwi') { for (let q = 0; q < 10; q++) { const a = q / 10 * 6.28; ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.45, Math.sin(a) * ry * 0.17, 1.6, 1, 0, 0, 7); ctx.fill(); } ctx.fillStyle = '#f4ffd8'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.2, ry * 0.08, 0, 0, 7); ctx.fill(); }
      else if (k === 'peach' || k === 'plum') { ctx.beginPath(); ctx.ellipse(0, 0, r * 0.28, ry * 0.15, 0, 0, 7); ctx.fill(); }
      else for (let q = 0; q < (k === 'melon' ? 7 : 3); q++) { ctx.beginPath(); ctx.ellipse((q - (k === 'melon' ? 3 : 1)) * r * 0.22, (q % 2 ? 1 : -1) * ry * 0.08, 2.2, 1.4, 0.4, 0, 7); ctx.fill(); } }
    else if (k === 'citrus' || k === 'lemon') { ctx.strokeStyle = rim; ctx.lineWidth = 1.5; for (let q = 0; q < 8; q++) { const a = q / 8 * 6.28; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * ry * 0.3); ctx.stroke(); } }
    return; }
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(3, 5, r, ry, 0, 0, 7); ctx.fill();
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, ry, 0, 0, 7); ctx.fill();
  if (k === 'melon') { ctx.strokeStyle = pd; ctx.lineWidth = 4; for (let q = -2; q <= 2; q++) { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(q) * r * 0.32 + 2, r * 0.97, 0, -1.4, 1.4); if (q) ctx.stroke(); } ctx.beginPath(); ctx.moveTo(0, -r * 0.97); ctx.lineTo(0, r * 0.97); ctx.stroke(); }
  if (k === 'kiwi') { ctx.fillStyle = 'rgba(70,45,20,.35)'; for (let q = 0; q < 14; q++) { ctx.beginPath(); ctx.arc(Math.cos(q * 2.4) * r * 0.7, Math.sin(q * 3.1) * ry * 0.7, 1.2, 0, 7); ctx.fill(); } }
  if (k === 'citrus' || k === 'lemon') { ctx.fillStyle = 'rgba(0,0,0,.08)'; for (let q = 0; q < 10; q++) { ctx.beginPath(); ctx.arc(Math.cos(q * 2.1) * r * 0.6, Math.sin(q * 1.7) * ry * 0.6, 1.3, 0, 7); ctx.fill(); } }
  if (k === 'peach') { ctx.strokeStyle = 'rgba(200,80,60,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-r * 0.2, 0, r * 0.8, -0.9, 0.9); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(-r * 0.38, -ry * 0.42, r * 0.22, ry * 0.13, -0.6, 0, 7); ctx.fill();
  if (k === 'apple' || k === 'peach' || k === 'mango' || k === 'plum') { ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -ry * 0.8); ctx.quadraticCurveTo(2, -ry - 8, 5, -ry - 10); ctx.stroke(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(10, -ry - 6, 8, 4, -0.5, 0, 7); ctx.fill(); }
  if (k === 'lemon') { ctx.fillStyle = pd; ctx.beginPath(); ctx.ellipse(r * 0.98, 0, 4, 3, 0, 0, 7); ctx.ellipse(-r * 0.98, 0, 4, 3, 0, 0, 7); ctx.fill(); } }
function launch(g, n) {
  for (let k = 0; k < n; k++) { const x = rand(50, W - 50), bomb = !(g.frn > 0) && (g.mode === 'classic' ? Math.random() < Math.min(0.22, 0.06 + g.el * 0.002) : Math.random() < (g.mode === 'arcade' ? 0.1 + Math.min(0.08, g.el * 0.0015) : 0.12));
    const gold = !bomb && Math.random() < 0.04, k = bomb ? [0, 0, 0, 0, 0, '#352d5c', 25, 'bomb'] : gold ? [0, 0, 0, 0, 0, '#f2c14e', 24, 'gold'] : pick(FR);
    g.f.push({ x, y: H + 30, vx: (W / 2 - x) * rand(0.2, 0.7), vy: -rand(560, 700) * Math.sqrt(H / 600), r: k[6] + 2, k, c: k[5], bomb, gold, pw: g.mode === 'arcade' && !bomb && !gold && !(g.frn > 0) && Math.random() < 0.07 ? pick(['frz', 'frn', 'dbl']) : null, rot: rand(-3, 3), a: 0, cut: false }); }
}
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)); return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
arcade({
  fluid: { minH: 460, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  goal: 20,
  perks: [['life', '❤️', 'Thêm mạng', 'Extra life', '+1 mạng (cổ điển)', '+1 life (classic)', 2, 100], ['time', '⏱', 'Thêm giờ', 'Extra time', '+5 giây (chế độ 60 giây)', '+5 s (timed mode)', 3, 60], ['guard', '🧯', 'Gỡ bom', 'Defuser', 'Bom đầu tiên không nổ', 'Your first bomb fizzles', 2, 150]],
  coins: (score) => score / 5,
  W, H, modes: [['classic', 'Cổ điển', 'Classic'], ['time', '60 giây', '60 seconds'], ['arcade', 'Siêu tốc', 'Arcade']],
  sub: (m) => (m === 'arcade' ? T('60 giây · chém quả phép: ❄️ đóng băng, 🔥 mưa quả, ✖2 nhân điểm', '60 s · slice power fruit: ❄️ freeze, 🔥 frenzy, ✖2 double points') : m === 'classic' ? T('Vuốt để chém · rơi 3 quả hoặc chém bom là thua', 'Swipe to slice · drop 3 or hit a bomb and it\'s over') : T('Vuốt để chém thật nhiều trong 60 giây · bom trừ điểm', 'Slice as many as you can in 60 s · bombs cost points')),
  init(mode, api) { return { mode, maxL: 3 + api.perk('life'), guard: api.perk('guard'), f: [], half: [], trail: [], score: 0, lives: 3 + api.perk('life'), splat: [], miss: [], el: 0, time: 60 + api.perk('time') * 5, wave: 0.8, last: null, swipeCut: 0, best: 0 }; },
  update(dt, g, api) {
    // [w21] Siêu tốc: quả phép ❄️ đóng băng (chậm + dừng giờ), 🔥 cuồng nộ (mưa quả, không bom), ✖2 nhân đôi điểm
    g.frz = Math.max(0, (g.frz || 0) - dt); g.frn = Math.max(0, (g.frn || 0) - dt); g.dbl = Math.max(0, (g.dbl || 0) - dt); const raw = dt; if (g.frz > 0) dt *= 0.35;
    if (g.frn > 0 && (g.fz = (g.fz || 0) - raw) <= 0) { g.fz = 0.2; launch(g, 1 + (Math.random() < 0.4 ? 1 : 0)); }
    g.el += dt; g.wave -= dt; if (g.mode !== 'classic' && !(g.frz > 0)) g.time -= raw;
    if (g.wave <= 0) { launch(g, 1 + Math.floor(Math.random() * Math.min(5, 1 + g.el / 15))); g.wave = Math.max(0.7, 1.7 - g.el * 0.012); }
    for (const f of g.f) { f.vy += G * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.rot * dt; }
    for (const h of g.half) { h.vy += G * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.a += h.rot * dt; }
    g.half = g.half.filter((h) => h.y < H + 60);
    for (const f of g.f) if (!f.cut && f.vy > 0 && f.y > H + 40) { f.cut = true; if (!f.bomb && g.mode === 'classic') { g.lives--; g.miss.push({ x: Math.max(20, Math.min(W - 20, f.x)), t: 0 }); Hub.sound.tone(200, 0.15, 'sawtooth', 0.08); api.shake(4); } }
    g.f = g.f.filter((f) => !f.cut);
    const now = api.t; g.trail = g.trail.filter((p) => now - p.t < 0.18); for (const sp of g.splat) sp.t += dt; g.splat = g.splat.filter((sp) => sp.t < 2.5); for (const m of g.miss) m.t += dt; g.miss = g.miss.filter((m) => m.t < 1.2);
    if ((g.mode === 'classic' && g.lives <= 0) || (g.mode !== 'classic' && g.time <= 0)) finish(g, api);
  },
  down(x, y, g, api) { g.last = [x, y]; g.swipeCut = 0; },
  move(x, y, d, g, api) {
    if (!d || api.state !== 'run' || !g.last) return; const [ax, ay] = g.last; g.last = [x, y]; g.trail.push({ x, y, t: api.t });
    for (const f of g.f) if (!f.cut && segDist(f.x, f.y, ax, ay, x, y) < f.r) { f.cut = true;
      if (f.bomb) { api.P.burst(f.x, f.y, '#f29c3c', 30, 260, 100); api.shake(12); Hub.vibrate(120); if (g.mode === 'classic') { if (g.guard > 0) { g.guard--; Hub.toast(T('🧯 Bom đã được gỡ!', '🧯 Bomb defused!')); continue; } g.lives = 0; return finish(g, api, true); } g.score = Math.max(0, g.score - 10); api.P.text(f.x, f.y - 20, '-10', '#e8536f'); continue; }
      const ang = Math.atan2(y - ay, x - ax); g.swipeCut++; const pts = (f.gold ? 10 : 1) * (g.dbl > 0 ? 2 : 1); g.score += pts;
      if (f.pw) { if (f.pw === 'frz') g.frz = 5; if (f.pw === 'frn') g.frn = 4; if (f.pw === 'dbl') g.dbl = 7; api.P.text(f.x, f.y - 34, { frz: T('ĐÓNG BĂNG!', 'FREEZE!'), frn: T('CUỒNG NỘ!', 'FRENZY!'), dbl: T('ĐIỂM ×2!', 'DOUBLE!') }[f.pw], { frz: '#9fe3ff', frn: '#ff9f43', dbl: '#ffe066' }[f.pw]); Hub.sound.play('bonus'); api.flash && api.flash({ frz: '#bfefff', frn: '#ffd0a0', dbl: '#fff3b0' }[f.pw], 0.3); } if (f.gold) api.P.text(f.x, f.y - 26, '+10', '#ffd84a');
      for (const s of [-1, 1]) g.half.push({ x: f.x, y: f.y, vx: f.vx * 0.5 + Math.cos(ang + s * 1.57) * 80, vy: f.vy * 0.4 + Math.sin(ang + s * 1.57) * 80, k: f.k, gold: f.gold, a: ang + (s < 0 ? Math.PI : 0), rot: s * 3, side: s });
      g.splat.push({ x: f.x, y: f.y, c: f.c, r: f.r * rand(0.9, 1.3), a: rand(0, 6), t: 0 });
      api.P.burst(f.x, f.y, f.c, 14, 150, 400); Hub.sound.tone(520 + g.swipeCut * 70, 0.05, 'triangle', 0.12);
      if (g.swipeCut >= 3) { const b = g.swipeCut; g.score += 1; api.P.text(f.x, f.y - 30, T('Combo ', 'Combo ') + b + '!', '#e8862a'); if (b >= 5) Hub.unlock('combo5'); } }
  },
  up(x, y, g) { g.last = null; g.swipeCut = 0; },
  draw(ctx, g, api) {
    cached(ctx, 'wood', W, H, (ctx, W, H) => { // [w20] mặt thớt gỗ vẽ sẵn (trước đây vẽ lại gradient + 18 đường cong mỗi khung)
      const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#8a5d3b'); gr.addColorStop(1, '#5a3a24'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i * 60 < W; i++) { const x = i * 60; ctx.fillStyle = i % 2 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.04)'; ctx.fillRect(x, 0, 60, H); ctx.fillStyle = 'rgba(40,22,10,.45)'; ctx.fillRect(x, 0, 2, H);
        ctx.strokeStyle = 'rgba(40,22,10,.16)'; ctx.lineWidth = 1.5; for (let q = 0; q < 3; q++) { ctx.beginPath(); const gx = x + 14 + q * 16; ctx.moveTo(gx, 0); ctx.bezierCurveTo(gx + 6, H * 0.3, gx - 6, H * 0.6, gx + 3, H); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,230,190,.05)'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.ellipse(x + 30 + Math.sin(i * 7 + k) * 18, (k + 0.5) * H / 6 + Math.cos(i * 3 + k) * 30, 7, 3, 0, 0, 7); ctx.fill(); } }
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,10,4,.45)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); });
    for (const sp of g.splat) { ctx.globalAlpha = 0.55 * Math.max(0, 1 - sp.t / 2.5); ctx.fillStyle = sp.c; ctx.beginPath(); for (let q = 0; q < 9; q++) { const a = sp.a + q * 0.698, rr = sp.r * (q % 2 ? 0.55 : 1) * (1 + 0.15 * Math.sin(q * 3 + sp.a)); ctx.lineTo(sp.x + Math.cos(a) * rr, sp.y + Math.sin(a) * rr); } ctx.fill(); } ctx.globalAlpha = 1;
    for (const h of g.half) { ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a); if (h.gold) { ctx.beginPath(); ctx.rect(-40, 0, 80, 40); ctx.clip(); drawFruit(ctx, h, false); } else drawFruit(ctx, h, true); ctx.restore(); }
    for (const f of g.f) if (f.pw) { const c = { frz: '#7fd6ff', frn: '#ff8c3a', dbl: '#ffd84a' }[f.pw]; ctx.globalAlpha = 0.35 + 0.2 * Math.sin(api.t * 10); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 12, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 8, 0, 7); ctx.stroke(); text(ctx, { frz: '❄️', frn: '🔥', dbl: '✖2' }[f.pw], f.x, f.y - f.r - 12, 16, '#fff', 'center', 900); }
    for (const f of g.f) { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.bomb ? f.a * 0.2 : f.a); drawFruit(ctx, f, false); ctx.restore(); }
    for (const m of g.miss) { ctx.globalAlpha = Math.max(0, 1 - m.t / 1.2); text(ctx, '✕', m.x, H - 14 - m.t * 20, 26, '#e8536f', 'center', 900); } ctx.globalAlpha = 1;
    if (g.trail.length > 1) { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const [w0, col] of [[3.2, 'rgba(173,216,255,.55)'], [1, '#fff']]) { ctx.strokeStyle = col; for (let i = 1; i < g.trail.length; i++) { const a = g.trail[i - 1], b = g.trail[i]; ctx.lineWidth = (2 + i * 0.8) * w0; ctx.globalAlpha = i / g.trail.length; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } } ctx.globalAlpha = 1; }
    text(ctx, String(g.score), 20, 50, 34, '#fff', 'left', 900);
    if (g.mode === 'classic') for (let k = 0; k < g.maxL; k++) text(ctx, k < g.maxL - g.lives ? '✖' : '✕', W - 24 - k * 26, 44, 22, k < g.maxL - g.lives ? '#e8536f' : 'rgba(255,255,255,.35)', 'center', 900);
    else text(ctx, Math.ceil(Math.max(0, g.time)) + 's', W - 20, 48, 24, g.time < 10 ? '#f6a6c5' : '#fff', 'right', 900);
    { let y = 76; for (const [v, lab, c] of [[g.frz, '❄️ ', '#9fe3ff'], [g.frn, '🔥 ', '#ffb36b'], [g.dbl, '✖2 ', '#ffe066']]) if (v > 0) { text(ctx, lab + v.toFixed(1) + 's', W - 20, y, 15, c, 'right', 900); y += 20; } if (g.frz > 0) { ctx.fillStyle = 'rgba(160,220,255,.12)'; ctx.fillRect(0, 0, W, H); } }
  }
});
function finish(g, api, bomb) { if (api.state !== 'run') return; if (g.score >= 100) Hub.unlock('s100'); if (g.score >= 250) Hub.unlock('s250'); api.end(g.score, { title: bomb ? T('Bùm! Trúng bom', 'Boom! A bomb') : g.mode !== 'classic' ? T('Hết giờ!', 'Time\'s up!') : T('Rơi mất 3 quả', 'Dropped three'), lines: [T('Điểm: ', 'Score: ') + g.score] }); }
