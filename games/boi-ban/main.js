// Bồi Bàn Thăng Bằng – Bông bưng chồng tách trên khay. Di chuyển để giữ chồng tách không đổ, phục vụ khách kịp lúc; mỗi lần phục vụ chồng tách cao thêm.
import { arcade, Hub, T, text, panel, bong, rand, irand, clamp } from './arcade.js';
let W = 360, TABLES = [48, 136, 224, 312]; const H = 600, FLOOR = 470, CUPC = ['#fff', '#ffe1ec', '#e3f1ff', '#e6f7e8', '#fff3d6', '#efe9ff'];
function customer(g) { const free = TABLES.map((_, i) => i).filter((i) => !g.cust.some((c) => c.i === i) && Math.abs(TABLES[i] - g.x) > 60); if (!free.length) return; const i = free[irand(0, free.length - 1)], pat = Math.max(9, 20 - g.served * 0.25) * (g.mode === 'windy' ? 1.1 : 1); g.cust.push({ i, pat, max: pat, face: irand(0, 7), hold: 0 }); }
arcade({
  wide: 1000, resize(w) { W = w; const n = Math.max(4, Math.floor((w - 8) / 88)); TABLES = Array.from({ length: n }, (_, i) => w / 2 + (i - (n - 1) / 2) * 88); }, /* [w20] sân rộng: thêm bàn khách */
  perks: [['steady', '🧘', 'Tay vững', 'Steady hands', 'Chồng tách lắc ít hơn', 'Stack sways less', 4, 40], ['grip', '🧤', 'Khay chống trượt', 'Grip tray', 'Nghiêng nhiều hơn mới đổ', 'Can tilt further before falling', 3, 55], ['tray', '🍽️', 'Khay rộng', 'Wide tray', 'Ít bị xô đẩy', 'Fewer bumps and nudges', 3, 50], ['save', '🪄', 'Cứu nguy', 'Rescue', 'Đỡ chồng tách 1 lần mỗi ván', 'Catch the stack once per run', 2, 120]],
  coins: (s) => s / 24,
  goal: 150, W, H, modes: [['normal', 'Nhà hàng', 'Restaurant'], ['windy', 'Sân thượng gió', 'Windy terrace']],
  sub: (m) => (m === 'windy' ? T('Gió thổi đẩy chồng tách · điểm ×1.5', 'Wind pushes the stack · score ×1.5') : T('Giữ ← → hoặc chạm hai bên màn hình', 'Hold ← → or touch either side')),
  startOnTap: false,
  init: (mode, api) => ({ mode, x: W / 2, v: 0, th: 0.04, w: 0, cups: 1, served: 0, score: 0, hearts: 3, cust: [], custT: 1, t: 0, dir: 0, touch: 0, wind: 0, windT: 4, bumpT: 6, fx: [], fall: 0, saves: api.perk('save'), damp: 0.6 + api.perk('steady') * 0.35, steady: api.perk('steady'), lim: 0.7 + api.perk('grip') * 0.09, tray: 1 - api.perk('tray') * 0.2, walk: 0 }),
  down(x, y, g) { g.touch = x < W / 2 ? -1 : 1; },
  move(x, y, isDown, g) { if (isDown) g.touch = x < W / 2 ? -1 : 1; },
  up(x, y, g) { g.touch = 0; },
  update(dt, g, api) { g.t += dt; for (const f of g.fx) f.t += dt; g.fx = g.fx.filter((f) => f.t < 1);
    if (g.fall) { g.fall += dt; g.th += Math.sign(g.th) * dt * 3; if (g.fall > 1.1) api.end(Math.floor(g.total), { title: T('Choang! Đổ hết rồi!', 'Crash! It all fell!'), lines: [T('Đã phục vụ: ', 'Served: ') + g.served, T('Chồng cao nhất: ', 'Tallest stack: ') + g.cups + T(' tách', ' cups')] }); return; }
    const k = api.held, kd = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), dir = kd || g.touch;
    const acc = dir * 620 - g.v * 2.4; g.v = clamp(g.v + acc * dt, -230, 230); g.x += g.v * dt; if (g.x < 22) { g.x = 22; g.v = 0; } if (g.x > W - 22) { g.x = W - 22; g.v = 0; } const a = g.x <= 22 || g.x >= W - 22 ? 0 : acc; g.walk += Math.abs(g.v) * dt;
    // con lắc ngược: chồng càng cao càng nhạy với gió/va chạm
    const L = 46 + g.cups * 7, G = 120 + g.cups * 7;
    if (g.mode === 'windy') { g.windT -= dt; if (g.windT < 0) { g.windT = rand(3, 6); g.wind = rand(-1, 1) * (0.6 + Math.min(1.4, g.t / 120)); } } else g.wind *= 0.98;
    g.bumpT -= dt; if (g.bumpT < 0) { g.bumpT = rand(4, 8) * Math.max(0.45, 1 - g.served * 0.02); g.w += rand(-1, 1) * (0.25 + g.cups * 0.025) * g.tray; Hub.sound.tone(300, 0.03, 'triangle', 0.03); }
    const wob = Math.sin(g.t * 1.7) * 0.15 * (g.cups / 15) * g.tray;
    const S = G * (Math.max(0.5, 1.3 - g.cups * 0.035) + g.steady * 0.04);
    g.w += ((G / L) * Math.sin(g.th) - (S / L) * g.th - (a * 0.11 / L) * Math.cos(g.th) + (g.wind * 0.55 + wob) * g.tray - g.damp * g.w) * dt; g.th += g.w * dt;
    if (Math.abs(g.th) > g.lim) { if (g.saves > 0) { g.saves--; g.th = Math.sign(g.th) * 0.1; g.w = 0; g.fx.push({ x: g.x, y: FLOOR - 140, s: T('Cứu nguy!', 'Saved!'), t: 0, c: '#7b68c8' }); Hub.sound.tone(880, 0.15, 'sine', 0.07); } else { g.fall = 0.01; api.shake(10); Hub.vibrate(80); Hub.sound.tone(120, 0.5, 'sawtooth', 0.1); return; } }
    g.custT -= dt; if (g.custT < 0) { g.custT = Math.max(2.2, 6 - g.served * 0.08); if (g.cust.length < Math.min(3, 1 + Math.floor(g.served / 6))) customer(g); }
    for (const c of g.cust) { c.pat -= dt; const at = Math.abs(TABLES[c.i] - g.x) < 26 && Math.abs(g.v) < 70 && Math.abs(g.th) < g.lim * 0.55; c.hold = at ? c.hold + dt : 0;
      if (c.hold > 0.45) { c.done = true; g.served++; const pts = Math.round((20 + g.cups * 5) * (0.5 + c.pat / c.max)); g.score += pts; g.cups++; g.fx.push({ x: TABLES[c.i], y: FLOOR - 120, s: '+' + pts, t: 0, c: '#3fb47a' }); api.P.burst(TABLES[c.i], FLOOR - 80, '#f2c14e', 14, 120, 200); Hub.sound.tone(700 + Math.min(g.cups, 20) * 20, 0.1, 'triangle', 0.08); if (g.cups >= 10) Hub.unlock('c10'); if (g.cups >= 30) Hub.unlock('c30'); }
      else if (c.pat <= 0) { c.done = true; g.hearts--; g.fx.push({ x: TABLES[c.i], y: FLOOR - 120, s: T('Khách bỏ về!', 'Customer left!'), t: 0, c: '#e8536f' }); Hub.sound.tone(180, 0.2, 'square', 0.06); } }
    g.cust = g.cust.filter((c) => !c.done); g.total = g.score * (g.mode === 'windy' ? 1.5 : 1);
    if (g.t >= 180) Hub.unlock('long');
    if (g.hearts <= 0) api.end(Math.floor(g.total), { title: T('Khách giận hết rồi!', 'Customers gave up!'), lines: [T('Đã phục vụ: ', 'Served: ') + g.served, T('Chồng cao nhất: ', 'Tallest stack: ') + g.cups + T(' tách', ' cups')] }); },
  idle(dt, g) { g.t += dt; g.th = Math.sin(g.t * 1.3) * 0.12; },
  draw(ctx, g, api) { ctx.fillStyle = g.mode === 'windy' ? '#dff1ff' : '#fbefe2'; ctx.fillRect(0, 0, W, H);
    if (g.mode === 'windy') { ctx.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { const x = ((k * 140 + g.t * 20 * (1 + k % 2)) % (W + 120)) - 60; ctx.beginPath(); ctx.ellipse(x, 90 + k * 45, 40, 14, 0, 0, 7); ctx.fill(); } ctx.strokeStyle = 'rgba(74,143,224,' + Math.min(0.5, Math.abs(g.wind) * 0.3) + ')'; ctx.lineWidth = 2; for (let k = 0; k < 6; k++) { const y = 150 + k * 50, x = ((g.t * 260 * Math.sign(g.wind || 1) + k * 77) % W + W) % W; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30 * Math.sign(g.wind || 1), y); ctx.stroke(); } }
    else { ctx.fillStyle = '#f3dcc4'; for (let x = 0; x < W; x += 40) ctx.fillRect(x, 0, 20, FLOOR - 120); ctx.fillStyle = '#fff'; panel(ctx, 40, 60, 110, 70, 8, '#cfe6f7'); panel(ctx, 210, 60, 110, 70, 8, '#cfe6f7'); }
    ctx.fillStyle = g.mode === 'windy' ? '#c9b9a0' : '#d9b48a'; ctx.fillRect(0, FLOOR, W, H - FLOOR); ctx.fillStyle = 'rgba(0,0,0,.06)'; for (let x = 0; x < W; x += 36) ctx.fillRect(x, FLOOR, 2, H - FLOOR);
    TABLES.forEach((tx, i) => { const c = g.cust.find((q) => q.i === i); panel(ctx, tx - 30, FLOOR - 58, 60, 8, 4, '#a0704f'); ctx.fillStyle = '#8a5d3f'; ctx.fillRect(tx - 3, FLOOR - 50, 6, 50);
      if (c) { face(ctx, c.face, tx, FLOOR - 76, 14, c.pat / c.max); const f = c.pat / c.max; panel(ctx, tx - 22, FLOOR - 104, 44, 6, 3, 'rgba(0,0,0,.15)'); panel(ctx, tx - 22, FLOOR - 104, 44 * f, 6, 3, f > 0.5 ? '#3fb47a' : f > 0.25 ? '#f2c14e' : '#e8536f'); if (c.hold > 0) { ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tx, FLOOR - 76, 20, -Math.PI / 2, -Math.PI / 2 + c.hold / 0.45 * 6.28); ctx.stroke(); } cup(ctx, tx + 28, FLOOR - 101, 5); } });
    // bồi bàn
    const bob = Math.sin(g.walk * 0.09) * 3, bx = g.x, by = FLOOR - 26 + bob; ctx.fillStyle = '#352d5c'; ctx.fillRect(bx - 10, FLOOR - 16, 5, 16 - Math.max(0, Math.sin(g.walk * 0.09) * 5)); ctx.fillRect(bx + 5, FLOOR - 16, 5, 16 - Math.max(0, -Math.sin(g.walk * 0.09) * 5));
    bong(ctx, bx, by - 8, 22, { look: clamp(g.v / 200, -1, 1) }); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.moveTo(bx - 7, by + 12); ctx.lineTo(bx + 7, by + 12); ctx.lineTo(bx, by + 17); ctx.fill();
    const ty = by - 62; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(bx + 16, by - 6); ctx.lineTo(bx + 4, ty + 4); ctx.stroke(); panel(ctx, bx - 26, ty, 52, 5, 2, '#9aa0b5');
    ctx.save(); ctx.translate(bx, ty); ctx.rotate(g.th); for (let i = 0; i < g.cups; i++) { const y = -i * 13; panel(ctx, -11, y - 4, 22, 4, 2, '#e3dcf5'); ctx.fillStyle = CUPC[i % CUPC.length]; ctx.beginPath(); ctx.moveTo(-9, y - 4); ctx.lineTo(9, y - 4); ctx.lineTo(7, y - 13); ctx.lineTo(-7, y - 13); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.lineWidth = 1; ctx.stroke(); ctx.beginPath(); ctx.arc(10, y - 8, 3, -1.4, 1.4); ctx.stroke(); } ctx.restore();
    const r = Math.abs(g.th) / g.lim; if (r > 0.6 && !g.fall) warn(ctx, bx + (g.th > 0 ? 40 : -40), ty - 36, 12 + Math.sin(g.t * 16) * 1.5);
    for (const f of g.fx) text(ctx, f.s, f.x, f.y - f.t * 40, 15, f.c, 'center', 900);
    panel(ctx, 0, 0, W, 34, 0, 'rgba(255,255,255,.7)'); text(ctx, String(Math.floor(g.total || 0)), 14, 25, 18, '#352d5c', 'left', 900); cup(ctx, W / 2 - 22, 18, 7); text(ctx, '×' + g.cups, W / 2 - 10, 25, 15, '#352d5c', 'left', 900); for (let i = 0; i < 3; i++) heart(ctx, W - 22 - i * 22, 17, 8, i < g.hearts ? '#e8536f' : 'rgba(53,45,92,.15)'); if (g.saves) text(ctx, T('Cứu ×', 'Save ×') + g.saves, W - 90, 25, 11, '#7b68c8', 'right', 900);
    // thanh nghiêng
    panel(ctx, W / 2 - 70, 40, 140, 8, 4, 'rgba(0,0,0,.1)'); ctx.fillStyle = r > 0.7 ? '#e8536f' : r > 0.4 ? '#f2c14e' : '#3fb47a'; const px = W / 2 + clamp(g.th / g.lim, -1, 1) * 66; ctx.beginPath(); ctx.arc(px, 44, 6, 0, 7); ctx.fill();
    if (api.state === 'run' && (g.t < 4 || Hub.isTouch)) { const al = g.t < 4 ? 0.55 : 0.32, L = api.held && (api.held.has('ArrowLeft') || api.held.has('KeyA')) || g.touch === -1, R = api.held && (api.held.has('ArrowRight') || api.held.has('KeyD')) || g.touch === 1;
      const q = tpx(ctx), r = clamp(46 * ctlK() / q, 36, 90), m = 16 / q, cy = H - r - m; /* [w27] nút gợi ý to theo px thật (≈92px), sát góc dưới nơi ngón cái chạm */
      for (const [x, on, ch] of [[r + m, L, '◀'], [W - r - m, R, '▶']]) { ctx.globalAlpha = on ? Math.min(1, al + 0.4) : al; ctx.fillStyle = on ? '#ffe9a8' : '#fff'; ctx.beginPath(); ctx.arc(x, cy, r * (on ? 0.94 : 1), 0, 7); ctx.fill(); ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3 / q; ctx.stroke(); text(ctx, ch, x, cy + r * 0.3, r * 0.8, '#352d5c', 'center', 900); } ctx.globalAlpha = 1; }
    if (!Hub.isTouch && api.state === 'run' && g.t < 5) text(ctx, T('← → hoặc A D để giữ thăng bằng', '← → or A D to keep balance'), W / 2, H - 14, 12, '#655e85', 'center', 700); }
});

// Khách hàng vẽ tay: 8 loài khác nhau, mặt buồn dần khi chờ lâu
const SPEC = [['#f6b26b', 'cat'], ['#a0704f', 'bear'], ['#fbf7f2', 'bunny'], ['#ee8a4a', 'fox'], ['#ffffff', 'panda'], ['#8fd18b', 'frog'], ['#f6d2b8', 'kid'], ['#c9b3f0', 'cat']];
function face(ctx, id, x, y, r, mood) { const [c, k] = SPEC[id % SPEC.length], ink = '#352d5c';
  ctx.fillStyle = k === 'panda' ? '#352d5c' : k === 'bunny' ? '#fbf7f2' : c;
  if (k === 'cat' || k === 'fox') { for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + d * r * 0.9, y - r * 0.2); ctx.lineTo(x + d * r * 0.75, y - r * 1.25); ctx.lineTo(x + d * r * 0.2, y - r * 0.8); ctx.fill(); } }
  else if (k === 'bear' || k === 'panda') { for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * r * 0.72, y - r * 0.72, r * 0.36, 0, 7); ctx.fill(); } }
  else if (k === 'bunny') { for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + d * r * 0.38, y - r * 1.25, r * 0.24, r * 0.65, d * 0.15, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.ellipse(x + d * r * 0.38, y - r * 1.2, r * 0.1, r * 0.42, d * 0.15, 0, 7); ctx.fill(); ctx.fillStyle = '#fbf7f2'; } }
  else if (k === 'frog') { for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * r * 0.45, y - r * 0.75, r * 0.34, 0, 7); ctx.fill(); } }
  ctx.fillStyle = c; ctx.strokeStyle = 'rgba(53,45,92,.18)'; ctx.lineWidth = 1.2; ctx.beginPath(); if (k === 'frog') ctx.ellipse(x, y, r * 1.1, r * 0.85, 0, 0, 7); else ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
  if (k === 'kid') { ctx.fillStyle = '#5b3a28'; ctx.beginPath(); ctx.arc(x, y - r * 0.25, r * 0.95, Math.PI * 1.05, Math.PI * 1.95); ctx.fill(); }
  if (k === 'fox') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - r * 0.75, y + r * 0.1); ctx.quadraticCurveTo(x, y + r * 1.15, x + r * 0.75, y + r * 0.1); ctx.quadraticCurveTo(x, y + r * 0.45, x - r * 0.75, y + r * 0.1); ctx.fill(); }
  if (k === 'panda') { ctx.fillStyle = '#352d5c'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + d * r * 0.36, y - r * 0.05, r * 0.24, r * 0.3, d * -0.5, 0, 7); ctx.fill(); } }
  const ey = k === 'frog' ? y - r * 0.75 : y - r * 0.1, ex = k === 'frog' ? r * 0.45 : r * 0.36; ctx.fillStyle = k === 'panda' ? '#fff' : ink; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * ex, ey, r * 0.12, 0, 7); ctx.fill(); }
  if (k === 'bear') { ctx.fillStyle = '#d9b48a'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.35, r * 0.38, r * 0.28, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x, y + r * 0.22, r * 0.09, 0, 7); ctx.fill();
  ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.2, r * 0.1); ctx.lineCap = 'round'; ctx.beginPath(); const m = mood > 0.5 ? 1 : mood > 0.25 ? 0 : -1, my = y + r * 0.52; ctx.moveTo(x - r * 0.26, my - m * r * 0.08); ctx.quadraticCurveTo(x, my + m * r * 0.2, x + r * 0.26, my - m * r * 0.08); ctx.stroke(); ctx.lineCap = 'butt';
  if (k !== 'panda' && k !== 'frog') { ctx.fillStyle = 'rgba(246,166,197,.6)'; for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(x + d * r * 0.62, y + r * 0.3, r * 0.15, 0, 7); ctx.fill(); } }
  if (mood <= 0.25) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(x + r * 0.9, y - r * 1.1); ctx.lineTo(x + r * 1.25, y - r * 0.7); ctx.lineTo(x + r * 0.85, y - r * 0.55); ctx.fill(); } }
function cup(ctx, x, y, s) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#352d5c'; ctx.lineWidth = Math.max(1, s * 0.22); ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.7); ctx.lineTo(x + s, y - s * 0.7); ctx.lineTo(x + s * 0.75, y + s * 0.7); ctx.lineTo(x - s * 0.75, y + s * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x + s * 1.05, y - s * 0.05, s * 0.4, -1.4, 1.4); ctx.stroke(); ctx.fillStyle = '#a0704f'; ctx.fillRect(x - s * 0.8, y - s * 0.6, s * 1.6, s * 0.3); }
function heart(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y + s * 0.9); ctx.bezierCurveTo(x - s * 1.3, y, x - s * 0.7, y - s * 0.95, x, y - s * 0.3); ctx.bezierCurveTo(x + s * 0.7, y - s * 0.95, x + s * 1.3, y, x, y + s * 0.9); ctx.fill(); }
function warn(ctx, x, y, s) { ctx.fillStyle = '#f2b53c'; ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 1.05, y + s * 0.8); ctx.lineTo(x - s * 1.05, y + s * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#352d5c'; ctx.fillRect(x - 1.2, y - s * 0.4, 2.4, s * 0.65); ctx.beginPath(); ctx.arc(x, y + s * 0.5, 1.6, 0, 7); ctx.fill(); }
// [w27] tỉ lệ px thật trên màn / đơn vị game; --ctl-k: hệ số cỡ nút chung
function tpx(ctx) { const c = ctx.canvas; return Math.max(0.2, (c.clientWidth || W) / W); }
let CK = 0; function ctlK() { if (!CK) CK = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')) || 1; return CK * Math.min(1.4, Math.max(1, (Math.min(innerWidth, innerHeight) * 0.07 + 20) / 46)); } // nhân thêm theo cỡ màn: iPad ≈1.4×
