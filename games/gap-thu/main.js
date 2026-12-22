// Máy Gắp Thú – kéo để chỉnh vị trí móc, thả tay để móc hạ xuống gắp. Gắp trúng tâm thì chắc tay hơn! Sưu tầm đủ 24 bé thú bông, từ thường tới huyền thoại.
import { arcade, Hub, T, text, panel, rand, irand, pick, clamp, hud } from './arcade.js';
let W = 360, R = 338; const H = 600, L = 22, TOP = 96, FLOOR = 470, CH = [L, 92], RAIL = 112;
const RAR = [[10, '#c9c3dd', 'Thường', 'Common'], [25, '#4a8fe0', 'Hiếm', 'Rare'], [60, '#9b59d6', 'Sử thi', 'Epic'], [150, '#f2c14e', 'Huyền thoại', 'Legendary']];
const P = [['🐻', 0], ['🐰', 0], ['🐱', 0], ['🐶', 0], ['🐷', 0], ['🐸', 0], ['🐥', 0], ['🐮', 0], ['🐼', 1], ['🦊', 1], ['🐨', 1], ['🐵', 1], ['🐯', 1], ['🐧', 1], ['🐢', 2], ['🦁', 2], ['🐙', 2], ['🦉', 2], ['🐬', 2], ['🦋', 2], ['🦄', 3], ['🐲', 3], ['🐳', 3], ['🌟', 3]];
function roll(g) { const r = Math.random(), lk = g.luck, rare = g.mode === 'rare'; const t = r < 0.02 + lk * 0.01 + (rare ? 0.04 : 0) ? 3 : r < 0.1 + lk * 0.025 + (rare ? 0.1 : 0) ? 2 : r < 0.34 + lk * 0.03 + (rare ? 0.12 : 0) ? 1 : 0; const opts = P.map((p, i) => [p, i]).filter(([p]) => p[1] === t); return pick(opts)[1]; }
function fill(g) { while (g.pz.length < Math.round(15 * (R - L) / 316)) { const k = roll(g); g.pz.push({ k, x: rand(CH[1] + 26, R - 26), y: rand(FLOOR - 160, FLOOR - 100), r: [24, 22, 21, 19][P[k][1]] + rand(-2, 2), vy: 0, vx: 0 }); } }
arcade({
  wide: 760, resize(w) { W = w; R = w - 22; }, /* [w20] sân rộng theo màn hình */
  perks: [['grip', '🦾', 'Móc chắc', 'Strong claw', 'Móc giữ chặt hơn 8%', 'Claw grips 8% tighter', 3, 60], ['token', '🎟️', 'Thêm lượt', 'Extra tokens', 'Thêm 2 lượt gắp mỗi ván', '+2 tries per run', 3, 70], ['luck', '🍀', 'May mắn', 'Lucky', 'Thú hiếm xuất hiện nhiều hơn', 'More rare plushies appear', 3, 80]],
  coins: (s) => s / 5, startOnTap: true,
  W, H, modes: [['normal', 'Máy thường', 'Classic'], ['rare', 'Máy hiếm', 'Rare machine']],
  sub: (m) => T('Bộ sưu tập: ', 'Collection: ') + Object.keys(Hub.get('album', {})).length + '/24 · ' + (m === 'rare' ? T('nhiều thú hiếm, móc lỏng hơn', 'more rares, looser claw') : T('kéo để chỉnh, thả tay để gắp', 'drag to aim, release to grab')),
  init: (mode, api) => { const g = { mode, cx: 200, tx: 200, cy: RAIL, st: 'aim', open: 1, held: null, tokens: 10 + api.perk('token') * 2, grip: api.perk('grip'), luck: api.perk('luck'), pz: [], score: 0, won: [], t: 0, aiming: false, slipAt: -1 }; fill(g); for (let i = 0; i < 120; i++) settle(g, 1 / 60); return g; },
  down(x, y, g) { if (g.st === 'aim' && g.tokens > 0) { g.aiming = true; g.tx = x; } },
  move(x, y, d, g) { if (d && g.aiming) g.tx = x; },
  up(x, y, g, api) { if (g.aiming) { g.aiming = false; drop(g, api); } },
  key(c, g, api) { if (c === 'Space' || c === 'ArrowDown' || c === 'Enter') drop(g, api); },
  update(dt, g, api) { const k = api.held; g.t += dt; if (g.st === 'aim') { if (k.has('ArrowLeft') || k.has('KeyA')) g.tx = g.cx - 200 * dt * 2; if (k.has('ArrowRight') || k.has('KeyD')) g.tx = g.cx + 200 * dt * 2; }
    if (g.st === 'aim') { g.open = Math.min(1, g.open + dt * 3); g.cx += clamp(g.tx - g.cx, -240 * dt, 240 * dt); g.cx = clamp(g.cx, CH[1] + 14, R - 22); }
    if (g.st === 'down') { g.cy += 260 * dt; const under = g.pz.filter((p) => Math.abs(p.x - g.cx) < p.r + 6); const stopY = under.length ? Math.min(...under.map((p) => p.y - p.r)) + 8 : FLOOR - 10; if (g.cy >= stopY) { g.cy = stopY; g.st = 'close'; g.ct = 0; Hub.sound.tone(300, 0.08, 'square', 0.05); } }
    else if (g.st === 'close') { g.ct += dt; g.open = Math.max(0, 1 - g.ct / 0.35); if (g.ct >= 0.45) { let best = null, bd = 1e9; for (const p of g.pz) { const dx = Math.abs(p.x - g.cx), dy = p.y - p.r - g.cy; if (dx < p.r + 4 && dy < 18 && dy > -p.r * 2 && dx < bd) { bd = dx; best = p; } }
        if (best) { const centre = 1 - clamp(bd / best.r, 0, 1), chance = clamp(0.42 + g.grip * 0.08 + centre * 0.4 - P[best.k][1] * 0.06 - (g.mode === 'rare' ? 0.08 : 0), 0.08, 0.95); if (Math.random() < chance) { g.held = best; g.pz.splice(g.pz.indexOf(best), 1); g.slipAt = Math.random() < (1 - chance) * 0.5 ? rand(0.3, 0.8) : -1; Hub.sound.tone(520, 0.06, 'triangle', 0.07); } else { api.P.text(g.cx, g.cy - 20, T('Trượt!', 'Slipped!'), '#e8536f'); best.vy = -60; Hub.sound.tone(200, 0.1, 'sine', 0.06); } }
        g.st = 'up'; } }
    else if (g.st === 'up') { g.cy -= 200 * dt; if (g.cy <= RAIL) { g.cy = RAIL; g.st = g.held ? 'carry' : 'back'; g.sx = g.cx; } }
    else if (g.st === 'carry') { g.cx -= 170 * dt; const prog = (g.sx - g.cx) / Math.max(1, g.sx - (CH[0] + CH[1]) / 2); if (g.slipAt > 0 && prog > g.slipAt && g.held) { const p = g.held; p.x = g.cx; p.y = g.cy + 30; p.vy = 0; g.pz.push(p); g.held = null; g.slipAt = -1; g.open = 1; api.P.text(g.cx, g.cy + 10, T('Ôi rơi mất!', 'Oops, dropped!'), '#e8536f'); Hub.sound.tone(180, 0.15, 'sine', 0.07); g.st = 'back'; }
      else if (g.cx <= (CH[0] + CH[1]) / 2) { g.cx = (CH[0] + CH[1]) / 2; g.open = 1; const p = g.held; g.held = null; g.won.push(p); win(g, api, p); g.st = 'back'; } }
    else if (g.st === 'back') { g.open = Math.min(1, g.open + dt * 3); g.cx += clamp(200 - g.cx, -200 * dt, 200 * dt); if (Math.abs(g.cx - 200) < 1) { g.st = 'aim'; g.tx = g.cx; fill(g); if (g.tokens <= 0) return api.end(g.score, { title: T('Hết lượt gắp', 'Out of tries'), lines: [T('Gắp được: ', 'Won: ') + (g.won.map((p) => P[p.k][0]).join(' ') || '–'), T('Bộ sưu tập: ', 'Collection: ') + Object.keys(Hub.get('album', {})).length + '/24'] }); } }
    settle(g, dt); },
  draw(ctx, g, api) { ctx.fillStyle = '#ffe1ea'; ctx.fillRect(0, 0, W, H); panel(ctx, 8, 40, W - 16, FLOOR + 70, 24, '#e8536f'); panel(ctx, 14, 46, W - 28, 40, 18, '#f6a6c5'); text(ctx, T('✦ MÁY GẮP THÚ ✦', '✦ PLUSH CLAW ✦'), W / 2, 73, 17, '#fff', 'center', 900);
    ctx.fillStyle = '#e8f6ff'; ctx.fillRect(L, TOP, R - L, FLOOR - TOP); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.moveTo(L + 30, TOP); ctx.lineTo(L + 60, TOP); ctx.lineTo(L + 10, FLOOR); ctx.lineTo(L, FLOOR); ctx.lineTo(L, TOP + 60); ctx.fill();
    ctx.fillStyle = '#352d5c'; ctx.fillRect(CH[0], FLOOR - 70, CH[1] - CH[0], 70); ctx.fillStyle = '#4a4185'; ctx.fillRect(CH[1] - 4, FLOOR - 74, 6, 74); text(ctx, '⬇', (CH[0] + CH[1]) / 2, FLOOR - 30, 22, '#f2c14e', 'center', 900);
    ctx.fillStyle = '#c9b8e8'; ctx.fillRect(L, RAIL - 18, R - L, 6);
    for (const p of g.pz) drawP(ctx, p); if (g.held) drawP(ctx, { ...g.held, x: g.cx, y: g.cy + 26 + g.held.r * 0.6 });
    ctx.strokeStyle = '#8a83a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(g.cx, RAIL - 12); ctx.lineTo(g.cx, g.cy); ctx.stroke(); ctx.fillStyle = '#6c58bf'; ctx.fillRect(g.cx - 14, RAIL - 22, 28, 12); ctx.fillStyle = '#9a90c0'; ctx.beginPath(); ctx.arc(g.cx, g.cy + 4, 9, 0, 7); ctx.fill();
    const o = 0.25 + g.open * 0.55; ctx.strokeStyle = '#7d75a0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(g.cx + s * 6, g.cy + 8); ctx.lineTo(g.cx + s * (8 + 18 * o), g.cy + 26); ctx.lineTo(g.cx + s * (4 + 10 * o), g.cy + 40); ctx.stroke(); } ctx.lineCap = 'butt';
    if (g.st === 'aim' && api.state === 'run') { ctx.strokeStyle = 'rgba(108,88,191,.3)'; ctx.setLineDash([5, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g.cx, g.cy + 42); ctx.lineTo(g.cx, FLOOR); ctx.stroke(); ctx.setLineDash([]); }
    panel(ctx, 20, FLOOR + 14, 150, 40, 14, '#fff'); hud(ctx, [['ticket', g.tokens + T(' lượt', ' tries')]], 95, FLOOR + 40, 15, '#352d5c', 'center', 900); panel(ctx, 190, FLOOR + 14, 150, 40, 14, '#fff'); hud(ctx, [['star', String(g.score)]], 265, FLOOR + 40, 15, '#352d5c', 'center', 900);
    text(ctx, g.won.slice(-12).map((p) => P[p.k][0]).join(''), W / 2, 30, 16, '#000', 'center', 400);
  }
});
// thú bông: ảnh emoji + bong bóng màu độ hiếm vẽ sẵn theo cỡ/độ nét (vẽ chữ emoji mỗi khung rất tốn trên điện thoại)
const SPR = new Map();
function drawP(ctx, p) {
  const sc = Math.min(3, Math.max(1, ctx.getTransform().a)), key = p.k + '|' + Math.round(p.r * sc); let s = SPR.get(key);
  if (!s) { const R = p.r * sc, n = Math.ceil(R * 2.4), c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), col = RAR[P[p.k][1]][1];
    x.globalAlpha = 0.4; x.fillStyle = col; x.beginPath(); x.arc(n / 2, n / 2, R, 0, 7); x.fill(); x.globalAlpha = 1;
    const hl = x.createRadialGradient(n / 2 - R * 0.4, n / 2 - R * 0.45, 0, n / 2 - R * 0.4, n / 2 - R * 0.45, R * 0.7); hl.addColorStop(0, 'rgba(255,255,255,.6)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = hl; x.beginPath(); x.arc(n / 2, n / 2, R, 0, 7); x.fill();
    x.font = '400 ' + (R * 1.5) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.fillText(P[p.k][0], n / 2, n / 2 + R * 0.55);
    s = { c, d: n / sc }; if (SPR.size > 300) SPR.clear(); SPR.set(key, s); }
  ctx.drawImage(s.c, p.x - s.d / 2, p.y - s.d / 2, s.d, s.d);
}
function settle(g, dt) { for (const p of g.pz) { p.vy += 900 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.vx *= 0.9; }
  for (let it = 0; it < 3; it++) { for (let i = 0; i < g.pz.length; i++) for (let j = i + 1; j < g.pz.length; j++) { const a = g.pz[i], b = g.pz[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, m = a.r + b.r - 4; if (d < m) { const nx = dx / d, ny = dy / d, q = (m - d) / 2; a.x -= nx * q; a.y -= ny * q; b.x += nx * q; b.y += ny * q; if (ny > 0.3) { b.vy = Math.min(b.vy, 0); } else if (ny < -0.3) a.vy = Math.min(a.vy, 0); } }
    for (const p of g.pz) { if (p.y > FLOOR - p.r * 0.85) { p.y = FLOOR - p.r * 0.85; p.vy = 0; } p.x = clamp(p.x, CH[1] + p.r * 0.8, R - p.r * 0.8); } } }
function drop(g, api) { if (g.st !== 'aim' || g.tokens <= 0 || api.state !== 'run') return; g.tokens--; g.st = 'down'; g.open = 1; Hub.sound.tone(400, 0.06, 'triangle', 0.06); }
function win(g, api, p) { const r = P[p.k][1], v = RAR[r][0]; g.score += v; api.P.burst((CH[0] + CH[1]) / 2, FLOOR - 40, RAR[r][1], 20, 160, 200); Hub.sound.play(r >= 2 ? 'win' : 'bonus');
  const al = Hub.get('album', {}), fresh = !al[p.k]; al[p.k] = (al[p.k] || 0) + 1; Hub.set('album', al); const n = Object.keys(al).length;
  Hub.toast(P[p.k][0] + ' ' + T(RAR[r][2], RAR[r][3]) + ' +' + v + (fresh ? T(' · Mới! ', ' · New! ') + n + '/24' : '')); Hub.unlock('first'); if (r === 3) Hub.unlock('legend'); if (n >= 6) Hub.unlock('album6'); if (n >= 12) Hub.unlock('album12'); if (n >= 24) Hub.unlock('album24'); }
