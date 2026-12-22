// Cá Lớn Nuốt Cá Bé – bơi khắp đại dương, ăn cá nhỏ hơn để lớn dần, tránh cá to hơn và sứa. Lớn đủ cỡ thì lên vùng biển mới, sâu hơn và nguy hiểm hơn.
import { arcade, Hub, T, text, rand, irand, pick, clamp, icons } from './arcade.js';
let W = 360, H = 600; const TOP = 50;
const ZONES = [['#bfe8ff', '#7cc4ee', 'Vịnh San Hô', 'Coral Bay'], ['#9fd8f0', '#4e9fd0', 'Rạn Đá Xanh', 'Blue Reef'], ['#7bbbe0', '#3a74b0', 'Biển Khơi', 'Open Sea'], ['#5d8fc8', '#2c4f8a', 'Vực Thẳm', 'The Deep'], ['#4a5fa8', '#221f55', 'Đáy Đại Dương', 'Ocean Floor']];
const FC = ['#f29c3c', '#e8536f', '#f2c14e', '#3fb47a', '#a99be0', '#5ad8d0', '#f6a6c5'];
function spawn(g) { const side = Math.random() < 0.5, z = g.zone, big = Math.random() < 0.28 + Math.min(0.2, z * 0.04);
  const r = big ? g.r * rand(1.15, 1.8 + z * 0.1) : g.r * rand(0.35, 0.92); const sp = rand(40, 80 + z * 12) * (big ? 0.9 : 1.1) * (g.mode === 'hard' ? 1.2 : 1);
  if (z >= 1 && Math.random() < 0.08 + z * 0.02) return g.fish.push({ jelly: true, x: rand(40, W - 40), y: H + 30, vx: 0, vy: -rand(25, 45), r: 14, ph: rand(0, 6) });
  g.fish.push({ x: side ? -r * 2 : W + r * 2, y: rand(TOP + 20, H - 30), vx: (side ? 1 : -1) * sp, vy: 0, r: clamp(r, 5, 90), c: pick(FC), ph: rand(0, 6), shark: r > 55 }); }
arcade({
  fluid: { minH: 460, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  goal: 150,
  perks: [['fin', '🐟', 'Vây khỏe', 'Strong fins', 'Bơi nhanh hơn 8%', 'Swim 8% faster', 3, 50], ['life', '❤️', 'Thêm mạng', 'Extra life', 'Thêm 1 mạng mỗi ván', '1 more life per run', 2, 120], ['grow', '🍤', 'Ăn khỏe', 'Big appetite', 'Lớn nhanh hơn 8%', 'Grow 8% faster', 3, 60]],
  coins: (s) => s / 6,
  W, H, modes: [['normal', '3 mạng', '3 lives'], ['hard', '1 mạng', '1 life']],
  sub: () => T('Kéo để bơi · ăn cá nhỏ hơn mình · tránh cá to và sứa', 'Drag to swim · eat smaller fish · avoid big ones and jellyfish'),
  init: (mode, api) => { const g = { mode, x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, r: 12, face: 1, fish: [], zone: 0, lives: mode === 'hard' ? 1 : 3 + api.perk('life'), maxL: mode === 'hard' ? 1 : 3 + api.perk('life'), sp: 190 * (1 + api.perk('fin') * 0.08), gr: 1 + api.perk('grow') * 0.08, score: 0, eaten: 0, inv: 0, next: 0.4, mouth: 0, bub: [] }; for (let i = 0; i < 6; i++) { spawn(g); const f = g.fish[g.fish.length - 1]; f.x = rand(20, W - 20); if (f.r > g.r) f.x = f.vx > 0 ? -60 : W + 60; } return g; },
  move(x, y, d, g) { if (d) { g.tx = x; g.ty = y; } },
  down(x, y, g) { g.tx = x; g.ty = y; },
  update(dt, g, api) { const k = api.held; g.inv -= dt; g.mouth = Math.max(0, g.mouth - dt * 4);
    let kx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0), ky = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    if (kx || ky) { g.tx = g.x + kx * 60; g.ty = g.y + ky * 60; }
    const dx = g.tx - g.x, dy = g.ty - g.y, d = Math.hypot(dx, dy), s = Math.min(d, g.sp * dt * (1 - Math.min(0.35, g.r / 200))); if (d > 1) { g.x += dx / d * s; g.y += dy / d * s; if (Math.abs(dx) > 3) g.face = dx > 0 ? 1 : -1; }
    g.x = clamp(g.x, g.r, W - g.r); g.y = clamp(g.y, TOP + g.r, H - g.r);
    g.next -= dt; if (g.next <= 0) { g.next = Math.max(0.35, 0.9 - g.zone * 0.08); if (g.fish.length < 14) spawn(g); }
    for (const f of g.fish) { f.ph += dt * 6; if (f.jelly) { f.y += f.vy * dt * (0.6 + Math.max(0, Math.sin(f.ph * 0.5))); f.x += Math.sin(f.ph * 0.3) * 10 * dt; } else { f.x += f.vx * dt; f.y += Math.sin(f.ph * 0.5) * 12 * dt; if ((f.shark || (g.mode === 'hard' && f.r > g.r * 1.02 && Math.abs(f.x - g.x) < 220)) && Math.abs(f.y - g.y) > 4) f.y += Math.sign(g.y - f.y) * (g.mode === 'hard' ? 38 + g.zone * 4 : 22) * dt; }
    // [w21] Khó: cá dữ lớn hơn đuổi theo, và đói bụng – 12 giây không ăn thì mất mạng (cũng hết ván vì chỉ 1 mạng)
    if (g.mode === 'hard') { g.hun = (g.hun ?? 12) - dt; if (g.hun <= 0) { api.shake(6); return api.end(g.score, { title: T('Đói lả rồi!', 'Starved!'), lines: [T('Vùng ', 'Zone ') + (g.zone + 1)] }); } } }
    g.fish = g.fish.filter((f) => !f.gone && f.x > -200 && f.x < W + 200 && f.y > -60);
    for (const f of g.fish) { const dd = Math.hypot(f.x - g.x, f.y - g.y); if (dd > f.r + g.r * 0.85) continue;
      if (f.jelly || f.r > g.r * 1.02) { if (g.inv > 0) continue; g.lives--; g.inv = 1.6; api.shake(7); Hub.vibrate(80); Hub.sound.tone(150, 0.2, 'sawtooth', 0.08); api.P.burst(g.x, g.y, '#fff', 18, 160, 0); if (g.lives <= 0) return api.end(g.score, { title: f.jelly ? T('Bị sứa chích!', 'Jellyfish sting!') : T('Bị nuốt chửng!', 'Gobbled up!'), lines: [T('Vùng biển: ', 'Zone: ') + (g.zone + 1) + ' · ' + T(ZONES[g.zone % 5][2], ZONES[g.zone % 5][3]), T('Đã ăn: ', 'Fish eaten: ') + g.eaten] }); g.x = W / 2; g.y = TOP + 40; g.tx = g.x; g.ty = g.y; break; }
      if (dd < g.r) { f.gone = true; g.hun = 12; g.mouth = 1; api.P.ring(f.x, f.y, '#ffffff', f.r * 2.2, 0.3); g.eaten++; const pts = Math.round(f.r * (1 + g.zone * 0.5)); g.score += pts; g.r = Math.sqrt(g.r * g.r + f.r * f.r * 0.22 * g.gr); api.P.text(f.x, f.y - 10, '+' + pts, '#fff'); Hub.sound.tone(380 + Math.min(500, g.r * 6), 0.05, 'triangle', 0.08);
        if (f.r >= 30) Hub.unlock('big'); if (g.eaten >= 100) Hub.unlock('eat100'); } }
    if (g.r >= 46) { g.zone++; g.r = 13; g.score += 100 * g.zone; Hub.sound.play('unlock'); Hub.toast(T('🌊 Vùng biển mới: ', '🌊 New zone: ') + T(ZONES[g.zone % 5][2], ZONES[g.zone % 5][3])); for (const f of g.fish) if (f.r > 20) f.gone = true; g.inv = 1.5; if (g.zone >= 3) Hub.unlock('zone3'); if (g.zone >= 6) Hub.unlock('zone6'); }
    if (Math.random() < dt * 3) g.bub.push({ x: rand(0, W), y: H + 5, r: rand(2, 5) }); for (const b of g.bub) b.y -= 40 * dt; g.bub = g.bub.filter((b) => b.y > -10); },
  draw(ctx, g, api) { const z = ZONES[g.zone % 5], sea = ctx.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, z[0]); sea.addColorStop(1, z[1]); ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.07)'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(60 + k * 90, 0); ctx.lineTo(20 + k * 90, H); ctx.lineTo(50 + k * 90, H); ctx.lineTo(80 + k * 90, 0); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; for (const b of g.bub) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.stroke(); }
    for (const f of g.fish) { if (f.jelly) { ctx.fillStyle = 'rgba(246,166,197,.85)'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, Math.PI, 0); ctx.fill(); ctx.strokeStyle = 'rgba(246,166,197,.8)'; ctx.lineWidth = 2; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(f.x + k * 5, f.y); ctx.quadraticCurveTo(f.x + k * 5 + Math.sin(f.ph + k) * 5, f.y + 12, f.x + k * 5, f.y + 22); ctx.stroke(); } continue; }
      fish(ctx, f.x, f.y, f.r, f.vx > 0 ? 1 : -1, f.shark ? '#8a93a8' : f.c, f.ph, 0); if (f.r > g.r * 1.02) { ctx.strokeStyle = 'rgba(232,83,111,.75)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 4, 0, 7); ctx.stroke(); } }
    ctx.globalAlpha = g.inv > 0 && (api.t * 12 | 0) % 2 ? 0.45 : 1; fish(ctx, g.x, g.y, g.r, g.face, '#fff', api.t * 6, g.mouth, true); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.roundRect(8, 8, W - 16, 34, 17); ctx.fill(); icons(ctx, 'heart', Math.max(0, g.lives), Math.max(g.lives, g.maxL || g.lives), 18, 25, 7); text(ctx, String(g.score), W / 2, 32, 18, '#352d5c', 'center', 900);
    if (g.mode === 'hard') { const hf = clamp((g.hun ?? 12) / 12, 0, 1); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(W - 110, 36, 90, 6); ctx.fillStyle = hf < 0.3 ? '#e8536f' : '#f2c14e'; ctx.fillRect(W - 110, 36, 90 * hf, 6); text(ctx, '🍽', W - 118, 43, 11, '#fff', 'right', 400); }
    const p = clamp((g.r - 13) / 33, 0, 1); ctx.fillStyle = '#e2d8f2'; ctx.fillRect(W - 110, 20, 90, 10); ctx.fillStyle = '#3fb47a'; ctx.fillRect(W - 110, 20, 90 * p, 10); text(ctx, (g.zone + 1) + '', W - 122, 31, 13, '#6c58bf', 'center', 900);
  }
});
function fish(ctx, x, y, r, dir, c, ph, mouth, me) { ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); const w = Math.sin(ph) * r * 0.15;
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(-r * 1.5, -r * 0.6 + w); ctx.lineTo(-r * 1.5, r * 0.6 + w); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(53,45,92,.2)'; ctx.lineWidth = Math.max(1, r * 0.06); ctx.stroke();
  if (me) { ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * 0.85, r * 0.22, r * 0.42, -0.5, 0, 7); ctx.fill(); ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.arc(r * 0.35, r * 0.25, r * 0.13, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(r * 0.5, -r * 0.15, Math.max(1.5, r * 0.12), 0, 7); ctx.fill();
  if (mouth > 0) { ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(r * 0.6, -r * 0.25 * mouth); ctx.lineTo(r * 0.6, r * 0.25 * mouth); ctx.fill(); }
  ctx.restore(); }
