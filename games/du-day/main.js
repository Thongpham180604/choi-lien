// Đu Dây – giữ để móc dây vào cái móc gần nhất phía trước, thả tay để bay vút đi. Đừng rơi xuống sông! Nhặt xu trên đường bay.
import { arcade, Hub, T, text, bong, rand, irand, clamp, hud } from './arcade.js';
let W = 360; const H = 600, WATER = H - 50, R = 14, G = 900;
let SKY = null;
arcade({
  wide: 1100, resize(w) { W = w; }, /* [w20] sân rộng theo màn hình */
  perks: [['reach', '🪝', 'Dây dài', 'Long rope', 'Tầm móc dây xa hơn 10%', 'Rope reaches 10% farther', 3, 50], ['boost', '💨', 'Bật mạnh', 'Spring', 'Tốc độ khi thả dây +5%', '+5% speed on release', 3, 60], ['float', '🛟', 'Phao bơi', 'Float', 'Rơi xuống sông được nảy lên 1 lần', 'Bounce back once from the river', 2, 150]],
  coins: (s, g) => s / 10 + g.coins,
  W, H, modes: [['normal', 'Bình thường', 'Normal'], ['far', 'Móc thưa', 'Sparse hooks']],
  sub: (m) => (m === 'far' ? T('Móc cách xa nhau hơn · điểm x1.5', 'Hooks are farther apart · score ×1.5') : T('Giữ để móc dây · thả để bay', 'Hold to hook · release to fly')),
  init: (mode, api) => { const g = { mode, x: 60, y: 200, vx: 140, vy: 0, hook: null, hold: false, hooks: [], items: [], genX: 120, cam: 0, best: 0, coins: 0, chain: 0, used: 0, range: 250 * (1 + api.perk('reach') * 0.1), boost: 1 + api.perk('boost') * 0.05, float: api.perk('float'), rot: 0, score: 0 };
    gen(g); g.hook = g.hooks[0]; g.hook.used = true; g.x = g.hook.x - 90; g.y = g.hook.y + 120; g.len = Math.hypot(g.x - g.hook.x, g.y - g.hook.y); return g; },
  down(x, y, g) { g.hold = true; grab(g); },
  up(x, y, g) { g.hold = false; release(g); },
  key(c, g) { if (c === 'Space' || c === 'ArrowUp') { g.hold = true; grab(g); } },
  update(dt, g, api) { const k = api.held; if (g.hold && !k.has('Space') && !k.has('ArrowUp') && g.kb) { g.hold = false; g.kb = false; release(g); } if (k.has('Space') || k.has('ArrowUp')) g.kb = true;
    const steps = 3, h = dt / steps; for (let s = 0; s < steps; s++) { g.vy += G * h; g.x += g.vx * h; g.y += g.vy * h;
      if (g.hook) { const dx = g.x - g.hook.x, dy = g.y - g.hook.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d; if (d > g.len) { g.x = g.hook.x + nx * g.len; g.y = g.hook.y + ny * g.len; const vr = g.vx * nx + g.vy * ny; if (vr > 0) { g.vx -= vr * nx; g.vy -= vr * ny; } } if (g.len > 70) g.len -= 50 * h; } }
    for (const o of g.hooks) if (o.amp) { o.ph += o.w * dt; o.x = o.bx + Math.sin(o.ph) * o.amp; }
    g.vx *= Math.pow(0.995, dt * 60); if (g.y < 30) { g.y = 30; g.vy = Math.max(0, g.vy); } g.rot += g.vx * dt * 0.03;
    g.cam += (g.x - 120 - (W - 360) * 0.12 - g.cam) * Math.min(1, dt * 4); if (g.x - g.cam < 20) g.x = g.cam + 20;
    gen(g); g.best = Math.max(g.best, g.x); g.score = Math.floor(g.best / 10 * (g.mode === 'far' ? 1.5 : 1)); const m = g.best / 10; if (m >= 300) Hub.unlock('d300'); if (m >= 1000) Hub.unlock('d1000'); if (m >= 2000) Hub.unlock('d2000');
    for (const it of g.items) if (!it.got && Math.hypot(it.x - g.x, it.y - g.y) < R + 10) { it.got = true; g.coins++; Hub.sound.tone(990, 0.04, 'triangle', 0.06); if (g.coins >= 30) Hub.unlock('c30'); }
    g.items = g.items.filter((i) => !i.got && i.x > g.cam - 40); g.hooks = g.hooks.filter((o) => o.x > g.cam - 300 || o === g.hook);
    if (g.y > WATER - R) { if (g.float > 0) { g.float--; g.y = WATER - R; g.vy = -760; g.vx = Math.max(g.vx, 160); g.hook = null; Hub.sound.play('bonus'); Hub.toast(T('🛟 Phao cứu! Còn ', '🛟 Saved by the float! Left: ') + g.float); api.P.burst(g.x - g.cam, WATER, '#bfe0ff', 16, 160, 300); return; }
      api.P.burst(g.x - g.cam, WATER, '#bfe0ff', 26, 200, 300); Hub.sound.tone(160, 0.25, 'sine', 0.1); Hub.vibrate(60); return api.end(g.score, { title: T('Tõm! Rơi xuống sông', 'Splash! Into the river'), lines: [T('Quãng đường: ', 'Distance: ') + Math.floor(g.best / 10) + ' m', T('Số móc: ', 'Hooks swung: ') + g.used + ' · 🪙 ' + g.coins] }); } },
  draw(ctx, g, api) { const cam = g.cam, sky = SKY || (SKY = (() => { const q = ctx.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#ffcfb4'); q.addColorStop(0.6, '#fff1e2'); q.addColorStop(1, '#e6f4ff'); return q; })()); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,214,150,.55)'; ctx.beginPath(); ctx.arc(W * 0.72, 150, 46, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,236,200,.9)'; ctx.beginPath(); ctx.arc(W * 0.72, 150, 30, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 3; k++) { const cx = ((k * 170 - cam * 0.1) % (W + 140) + W + 140) % (W + 140) - 70, cy = 80 + k * 55; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7); ctx.arc(cx + 18, cy - 7, 18, 0, 7); ctx.arc(cx + 38, cy, 13, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#d9c7ee'; ctx.beginPath(); ctx.moveTo(0, WATER); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, WATER - 120 - Math.sin((x + cam * 0.2) * 0.01) * 50 - Math.sin((x + cam * 0.2) * 0.027) * 20); ctx.lineTo(W, WATER); ctx.fill();
    ctx.fillStyle = '#b6e0d0'; ctx.beginPath(); ctx.moveTo(0, WATER); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, WATER - 50 - Math.sin((x + cam * 0.5) * 0.02) * 20); ctx.lineTo(W, WATER); ctx.fill();
    ctx.fillStyle = '#7cc4ee'; ctx.fillRect(0, WATER, W, H - WATER); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; for (let x = -((cam * 1.2) % 40); x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, WATER + 14); ctx.quadraticCurveTo(x + 10, WATER + 8, x + 20, WATER + 14); ctx.stroke(); }
    const near = !g.hook && pickHook(g); for (const o of g.hooks) { const x = o.x - cam; if (x < -20 || x > W + 20) continue; ctx.strokeStyle = 'rgba(53,45,92,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, o.y - 8); ctx.stroke();
      if (o.amp) { ctx.strokeStyle = 'rgba(242,156,60,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(o.bx - o.amp - cam, 6); ctx.lineTo(o.bx + o.amp - cam, 6); ctx.stroke(); } ctx.fillStyle = o === near ? '#3fb47a' : o.used ? '#c9c3dd' : o.amp ? '#f29c3c' : '#7b68c8'; ctx.beginPath(); ctx.arc(x, o.y, o === near ? 9 : 7, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, o.y, 3, 0, 7); ctx.fill(); }
    for (const it of g.items) { const s = Math.abs(Math.cos(api.t * 4 + it.x * 0.05)); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.ellipse(it.x - cam, it.y, 8 * s + 1, 8, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#c99a2e'; ctx.lineWidth = 1.5; ctx.stroke(); }
    if (g.hook) { ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(g.hook.x - cam, g.hook.y); ctx.lineTo(g.x - cam, g.y); ctx.stroke(); }
    else if (near) { ctx.strokeStyle = 'rgba(63,180,122,.35)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(near.x - cam, near.y); ctx.lineTo(g.x - cam, g.y); ctx.stroke(); ctx.setLineDash([]); }
    bong(ctx, g.x - cam, g.y, R, { rot: g.hook ? Math.atan2(g.y - g.hook.y, g.x - g.hook.x) - Math.PI / 2 : g.rot });
    text(ctx, Math.floor(g.best / 10) + ' m', W / 2, 42, 24, '#352d5c', 'center', 900); hud(ctx, [['coin', String(g.coins)]].concat(g.float ? [['buoy', String(g.float)]] : [], g.chain >= 5 ? [['link', String(g.chain)]] : []), W / 2, 66, 13, '#655e85');
  }
});
function gen(g) { while (g.genX < g.cam + W + 400) { const far = g.mode === 'far', diff = Math.min(1, g.genX / 25000); g.genX += rand(150, 210) * (far ? 1.22 : 1) * (1 + diff * 0.5 + Math.min(0.4, g.genX / 150000)); const y = rand(70, 190 + diff * 40), mv = g.genX > 5000 && Math.random() < 0.2 + diff * 0.3; g.hooks.push({ x: g.genX, bx: g.genX, y, amp: mv ? rand(30, 60 + diff * 30) : 0, w: rand(1, 2), ph: rand(0, 6) });
    if (Math.random() < 0.5) { const n = irand(3, 5); for (let i = 0; i < n; i++) g.items.push({ x: g.genX + 40 + i * 24, y: y + 150 + Math.sin(i * 0.8) * 20 }); } } }
function pickHook(g) { let best = null, bd = 1e9; for (const o of g.hooks) { if (o.x < g.x - 50) continue; const d = Math.hypot(o.x - g.x, o.y - g.y); if (d < g.range && o.y < g.y && d < bd) { bd = d; best = o; } } return best; }
function grab(g) { if (g.hook) return; const o = pickHook(g); if (!o) return; g.hook = o; g.len = Math.max(70, Math.hypot(o.x - g.x, o.y - g.y)); if (!o.used) { o.used = true; g.used++; g.chain++; if (g.chain >= 30) Hub.unlock('chain'); } Hub.sound.tone(420, 0.05, 'triangle', 0.07); }
function release(g) { if (!g.hook) return; g.hook = null; g.vx *= g.boost; g.vy *= g.boost; if (g.vy < -40) g.vy *= 1.08; Hub.sound.tone(620, 0.04, 'sine', 0.06); }
