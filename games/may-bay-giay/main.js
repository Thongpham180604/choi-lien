// Máy Bay Giấy – giữ để ngóc mũi lên, thả để chúc xuống lấy đà. Chui qua vòng gió để tăng tốc, nhặt sao, né cây và đàn chim. Bay được bao xa?
import { arcade, Hub, T, text, rand, irand, pick, clamp, hud, icon } from './arcade.js';
let W = 360, SX = 110; const H = 600, GROUND = H - 56;
arcade({
  wide: 1100, resize(w) { W = w; SX = 110 + Math.round((w - 360) * 0.12); }, /* [w20] sân rộng theo màn hình */
  perks: [['lift', '🪶', 'Giấy nhẹ', 'Light paper', 'Rơi chậm và mất ít đà khi bay lên', 'Sink slower and lose less speed climbing', 3, 50], ['boost', '🌀', 'Vòng gió mạnh', 'Strong rings', 'Vòng gió tăng tốc thêm 12%', 'Wind rings give 12% more speed', 3, 60], ['tape', '🩹', 'Băng dính', 'Tape patch', 'Chịu được 1 lần va chạm', 'Survive one crash into a bird or tree', 2, 140]],
  coins: (s) => s / 12,
  W, H, modes: [['calm', 'Trời lặng', 'Calm'], ['wind', 'Gió giật', 'Gusty']],
  sub: (m) => (m === 'wind' ? T('Gió giật lên xuống bất chợt · điểm x1.5', 'Sudden up/down gusts · score ×1.5') : T('Giữ để ngóc lên · thả để chúc xuống lấy đà', 'Hold to pitch up · release to dive for speed')),
  init: (mode, api) => ({ mode, x: 0, y: 220, a: 0.1, sp: 210, hold: false, obs: [], items: [], genX: 420, rings: 0, stars: 0, bonus: 0, hp: api.perk('tape'), lift: api.perk('lift'), boost: api.perk('boost'), gust: 0, gt: 3, inv: 0, trail: [], score: 0 }),
  down(x, y, g) { g.hold = true; },
  up(x, y, g) { g.hold = false; },
  update(dt, g, api) { const k = api.held, hold = g.hold || k.has('Space') || k.has('ArrowUp') || k.has('KeyW'); g.inv -= dt;
    const ta = hold ? -0.6 : 0.5; g.a += (ta - g.a) * Math.min(1, dt * 2.6);
    g.sp += (Math.sin(g.a) * (g.a > 0 ? 240 : 170 * (1 - g.lift * 0.12)) - g.sp * 0.05) * dt; g.sp = clamp(g.sp, 70, 460);
    if (g.sp < 95 && g.a < 0.2) g.a += dt * 1.4; // chòng chành – mũi tự chúc xuống
    if (g.mode === 'wind') { g.gt -= dt; if (g.gt <= 0) { g.gt = rand(2, 4.5); g.gust = rand(-1, 1) * 120; } g.gust *= Math.pow(0.5, dt); }
    g.x += Math.cos(g.a) * g.sp * dt; g.y += (Math.sin(g.a) * g.sp + 12 * (1 - g.lift * 0.25) + g.gust) * dt;
    if (g.y < 40) { g.y = 40; g.a = Math.max(g.a, 0.05); }
    g.trail.push([g.x, g.y]); if (g.trail.length > 26) g.trail.shift();
    const dist = g.x / 10; g.score = Math.floor((dist + g.bonus) * (g.mode === 'wind' ? 1.5 : 1)); if (dist >= 500) Hub.unlock('d500'); if (dist >= 2000) Hub.unlock('d2000');
    while (g.genX < g.x + W + 200) { const diff = Math.min(1, g.genX / 30000), r = Math.random(); g.genX += rand(170, 260) * (1.05 - diff * 0.3);
      if (r < 0.32) g.obs.push({ t: 'tree', x: g.genX, h: rand(90, 170 + diff * 120) });
      else if (r < 0.46 + diff * 0.12) g.obs.push({ t: 'bird', x: g.genX + 200, y: rand(90, GROUND - 140), vx: -rand(40, 80 + diff * 60), ph: rand(0, 6) });
      else if (r < 0.56 + diff * 0.2) g.obs.push({ t: 'balloon', x: g.genX, y: rand(90, GROUND - 200), ph: rand(0, 6), c: pick(['#e8536f', '#f29c3c', '#4a8fe0', '#7b68c8']) });
      if (Math.random() < 0.45) g.items.push({ t: 'ring', x: g.genX + rand(60, 110), y: rand(110, GROUND - 120) });
      else { const n = irand(3, 5), y0 = rand(90, GROUND - 100); for (let i = 0; i < n; i++) g.items.push({ t: 'star', x: g.genX + 60 + i * 26, y: y0 + Math.sin(i) * 16 }); } }
    for (const o of g.obs) if (o.t === 'bird') { o.x += o.vx * dt; o.ph += dt * 10; }
    for (const it of g.items) { if (it.got) continue; const d = Math.hypot(it.x - g.x, it.y - g.y);
      if (it.t === 'star' && d < 22) { it.got = true; g.stars++; g.bonus += 2; Hub.sound.tone(990, 0.04, 'triangle', 0.06); if (g.stars >= 50) Hub.unlock('star50'); }
      if (it.t === 'ring' && Math.abs(it.x - g.x) < 10 && Math.abs(it.y - g.y) < 30) { it.got = true; g.rings++; g.bonus += 10; g.sp = Math.min(460, g.sp + 95 * (1 + g.boost * 0.12)); Hub.sound.play('bonus'); api.P.burst(SX, g.y, '#5ad8d0', 14, 150, 0); api.P.text(SX, g.y - 30, '+10', '#3fb47a'); if (g.rings >= 20) Hub.unlock('ring20'); } }
    g.items = g.items.filter((i) => i.x > g.x - SX - 60 && !i.got); g.obs = g.obs.filter((o) => o.x > g.x - SX - 80 && !o.gone);
    const crash = (why) => { if (g.hp > 0 && why !== 'ground') { g.hp--; g.inv = 1.2; api.shake(6); Hub.sound.tone(200, 0.12, 'square', 0.07); Hub.toast(T('🩹 Dán băng dính! Còn ', '🩹 Patched up! Left: ') + g.hp); return false; } api.shake(9); Hub.vibrate(90); api.P.burst(SX, g.y, '#fff', 24, 200, 300);
      api.end(g.score, { title: why === 'ground' ? T('Đáp đất!', 'Landed!') : T('Va chạm!', 'Crashed!'), lines: [T('Quãng đường: ', 'Distance: ') + Math.floor(g.x / 10) + ' m', T('Vòng gió: ', 'Wind rings: ') + g.rings + ' · ⭐ ' + g.stars] }); return true; };
    if (g.y > GROUND - 6) { g.y = GROUND - 6; crash('ground'); return; }
    if (g.inv > 0) return;
    for (const o of g.obs) { let hit = false;
      if (o.t === 'tree') hit = Math.abs(o.x - g.x) < 26 && g.y > GROUND - o.h + 8;
      else if (o.t === 'bird') hit = Math.hypot(o.x - g.x, o.y - g.y) < 22;
      else hit = Math.hypot(o.x - g.x, o.y + Math.sin(o.ph + g.x * 0.01) * 10 - g.y) < 34;
      if (hit) { o.gone = o.t === 'bird'; if (crash(o.t)) return; return; } } },
  draw(ctx, g, api) { const cx = g.x - SX, sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#9fd4ff'); sky.addColorStop(0.7, '#e7f4ff'); sky.addColorStop(1, '#fff1dc'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 5; k++) { const x = ((k * 230 - cx * 0.2) % (W + 200) + W + 200) % (W + 200) - 100, y = 70 + (k * 67) % 200; ctx.beginPath(); ctx.arc(x, y, 18, 0, 7); ctx.arc(x + 24, y - 8, 22, 0, 7); ctx.arc(x + 48, y, 16, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#bfe3c5'; ctx.beginPath(); ctx.moveTo(0, GROUND); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, GROUND - 40 - Math.sin((x + cx * 0.4) * 0.012) * 24); ctx.lineTo(W, GROUND); ctx.fill();
    ctx.fillStyle = '#9ed8a8'; ctx.fillRect(0, GROUND, W, H - GROUND); ctx.fillStyle = '#8bc996'; for (let x = -((cx) % 40); x < W; x += 40) ctx.fillRect(x, GROUND, 20, H - GROUND);
    for (const it of g.items) { const x = it.x - cx; if (it.t === 'ring') { ctx.strokeStyle = 'rgba(90,216,208,.3)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.ellipse(x, it.y, 10, 32, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, it.y, 10, 32, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, it.y, 6, 26, 0, 0, 7); ctx.stroke(); } else { const pk = 1 + Math.sin(api.t * 6 + it.x) * 0.12; ctx.fillStyle = 'rgba(255,230,140,.35)'; ctx.beginPath(); ctx.arc(x, it.y, 15 * pk, 0, 7); ctx.fill(); icon(ctx, 'star', x, it.y, 10 * pk, { rot: Math.sin(api.t * 3 + it.x) * 0.3 }); } }
    for (const o of g.obs) { const x = o.x - cx;
      if (o.t === 'tree') { ctx.fillStyle = '#a07444'; ctx.fillRect(x - 7, GROUND - o.h * 0.45, 14, o.h * 0.45); ctx.fillStyle = '#4a9a64'; ctx.beginPath(); ctx.arc(x + 3, GROUND - o.h + 33, 30, 0, 7); ctx.arc(x - 13, GROUND - o.h * 0.55 + 3, 26, 0, 7); ctx.arc(x + 19, GROUND - o.h * 0.55 + 3, 26, 0, 7); ctx.fill(); ctx.fillStyle = '#5fb47a'; ctx.beginPath(); ctx.arc(x, GROUND - o.h + 30, 28, 0, 7); ctx.arc(x - 16, GROUND - o.h * 0.55, 24, 0, 7); ctx.arc(x + 16, GROUND - o.h * 0.55, 24, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(x - 8, GROUND - o.h + 22, 10, 0, 7); ctx.arc(x - 24, GROUND - o.h * 0.55 - 8, 8, 0, 7); ctx.fill(); }
      else if (o.t === 'bird') { const f = Math.sin(o.ph) * 9; ctx.strokeStyle = '#352d5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 14, o.y - f); ctx.quadraticCurveTo(x - 6, o.y - 4, x, o.y); ctx.quadraticCurveTo(x + 6, o.y - 4, x + 14, o.y - f); ctx.stroke(); }
      else { const y = o.y + Math.sin(o.ph + g.x * 0.01) * 10; ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x - 6, y - 30, 12, 60); ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.arc(x + 14, y + 6, 26, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.ellipse(x - 13, y - 14, 6, 10, 0.5, 0, 7); ctx.fill(); ctx.restore(); ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 14, y + 26); ctx.lineTo(x - 8, y + 44); ctx.moveTo(x + 14, y + 26); ctx.lineTo(x + 8, y + 44); ctx.stroke(); ctx.fillStyle = '#c99a62'; ctx.fillRect(x - 9, y + 42, 18, 12); } }
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); g.trail.forEach(([tx, ty], i) => (i ? ctx.lineTo(tx - cx, ty) : ctx.moveTo(tx - cx, ty))); ctx.stroke();
    ctx.save(); ctx.translate(SX, g.y); ctx.rotate(g.a); ctx.globalAlpha = g.inv > 0 && (api.t * 12 | 0) % 2 ? 0.5 : 1; ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-18, -12); ctx.lineTo(-10, 0); ctx.lineTo(-18, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#e2d8f2'; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-10, 0); ctx.lineTo(-14, 6); ctx.closePath(); ctx.fill(); ctx.restore();
    text(ctx, Math.floor(g.x / 10) + ' m', W / 2, 40, 24, '#352d5c', 'center', 900); hud(ctx, [['star', String(g.stars)], ['ring', String(g.rings)]].concat(g.hp ? [['aid', String(g.hp)]] : []), W / 2, 64, 13, '#655e85');
    const sp = clamp((g.sp - 70) / 390, 0, 1); ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.fillRect(W - 24, 90, 8, 120); ctx.fillStyle = sp > 0.6 ? '#3fb47a' : sp < 0.15 ? '#e8536f' : '#f2c14e'; ctx.fillRect(W - 24, 210 - 120 * sp, 8, 120 * sp);
  }
});
