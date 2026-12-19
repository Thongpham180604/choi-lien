// Bắc Cầu Que – giữ để cây que dài ra, thả tay để nó đổ xuống làm cầu. Vừa khít thì Bông qua được, ngắn hay dài quá là rơi!
import { arcade, Hub, T, text, rand, bong } from './arcade.js';
const W = 360, H = 600, TOP = 400, PX = 70;
function plat(x, sc = 0) { const w = rand(Math.max(16, 34 - sc * 0.4), Math.max(30, 84 - sc * 1.3)); return { x, w, bx: x, mv: sc >= 15 && Math.random() < Math.min(0.45, 0.15 + sc / 150) ? rand(18, 34) : 0, ph: rand(0, 6) }; }
arcade({
  W, H,
  perks: [['wide', '🎯', 'Mắt tinh', 'Sharp eye', 'Vùng hoàn hảo rộng hơn', 'Wider perfect zone', 3, 50], ['slow', '🐢', 'Que chậm', 'Slow stick', 'Que dài ra chậm hơn 10%', 'Stick grows 10% slower', 2, 60], ['revive', '🪂', 'Dù cứu hộ', 'Parachute', 'Được cứu 1 lần khi rơi', 'Saved once when falling', 2, 150]],
  coins: (score) => score,
  sub: () => T('Giữ màn hình (hoặc Space) để kéo dài que, thả để đặt cầu', 'Hold the screen (or Space) to grow the stick, release to drop it'),
  init(mode, api) { const a = { x: PX - 50, w: 60 }, g = { pz: 5 + api.perk('wide') * 2, gs: 1 - api.perk('slow') * 0.1, rev: api.perk('revive'), plats: [a], cam: a.x + a.w - PX, stick: 0, state: 'idle', ang: 0, bx: a.x + a.w - 14, score: 0, perfect: 0, run: 0, holding: false, fall: 0 }; addPlat(g); return g; },
  down(x, y, g) { if (g.state === 'idle') { g.state = 'grow'; g.holding = true; } },
  up(x, y, g) { if (g.state === 'grow') release(g); },
  key(c, g) { if (c === 'Space' && g.state === 'idle') { g.state = 'grow'; g.kb = true; } },
  update(dt, g, api) {
    g.mt = (g.mt || 0) + dt; const nxp = g.plats[g.i + 1]; if (nxp && nxp.mv && (g.state === 'idle' || g.state === 'grow')) { nxp.x = nxp.bx + Math.sin(g.mt * 1.6 + nxp.ph) * nxp.mv; }
    if (g.state === 'grow') { g.stick += 290 * g.gs * dt; if (g.stick > 560) g.stick = 560; if (g.kb && !api.held.has('Space')) { g.kb = false; release(g); } if (Math.floor(g.stick / 18) !== g.tk) { g.tk = Math.floor(g.stick / 18); Hub.sound.tone(300 + g.stick, 0.02, 'sine', 0.03); } }
    else if (g.state === 'drop') { g.ang += dt * 6.5; if (g.ang >= Math.PI / 2) { g.ang = Math.PI / 2; Hub.sound.tone(140, 0.08, 'square', 0.07); g.state = 'walk'; const cur = g.plats[g.i], nx = g.plats[g.i + 1], end = cur.x + cur.w + g.stick; g.ok = end >= nx.x && end <= nx.x + nx.w; g.target = g.ok ? nx.x + nx.w - 14 : end + 6;
        if (g.ok && Math.abs(end - (nx.x + nx.w / 2)) < g.pz) { g.perfect++; g.combo = (g.combo || 0) + 1; g.score += 1 + g.combo; api.P.text(nx.x + nx.w / 2 - g.cam, TOP - 30, T('Hoàn hảo! +', 'Perfect! +') + (1 + g.combo), '#e8536f'); Hub.sound.play('record'); if (g.combo >= 3) Hub.unlock('perfect3'); } else if (g.ok) { g.combo = 0; g.score++; } } }
    else if (g.state === 'walk') { g.bx += 210 * dt; g.run += dt; if (g.bx >= g.target) { g.bx = g.target; if (g.ok) { g.state = 'shift'; Hub.sound.play('bonus'); if (g.score >= 20) Hub.unlock('s20'); if (g.score >= 50) Hub.unlock('s50'); } else { g.state = 'fall'; Hub.sound.play('lose'); } } }
    else if (g.state === 'shift') { const nx = g.plats[g.i + 1], want = nx.x + nx.w - PX; g.cam += (want - g.cam) * Math.min(1, dt * 7); if (Math.abs(want - g.cam) < 1) { g.cam = want; g.i++; g.stickOld = { x: g.plats[g.i - 1].x + g.plats[g.i - 1].w, len: g.stick }; g.stick = 0; g.ang = 0; addPlat(g); g.state = 'idle'; } }
    else if (g.state === 'fall') { g.fall += dt; if (g.fall > 0.6 && g.rev > 0) { g.rev--; g.fall = 0; g.state = 'idle'; g.stick = 0; g.ang = 0; const c = g.plats[g.i]; g.bx = c.x + c.w - 14; Hub.toast(T('🪂 Dù cứu hộ! Thử lại', '🪂 Parachute! Try again')); Hub.sound.play('bonus'); return; } if (g.fall > 0.9) api.end(g.score, { title: T('Bông rơi mất rồi!', 'Bông fell!'), lines: [T('Cú hoàn hảo: ', 'Perfect drops: ') + g.perfect] }); }
  },
  draw(ctx, g, api) {
    const SK = [['#ffd6e5', '#c9b8ff'], ['#bfe6ff', '#fff3e0'], ['#ffcf9e', '#e8708f'], ['#2b2550', '#5b4a8f']], sk = SK[Math.floor(g.score / 15) % SK.length], sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, sk[0]); sky.addColorStop(1, sk[1]); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 6; i++) { const x = ((i * 140 - g.cam * 0.2) % (W + 200) + W + 200) % (W + 200) - 100; ctx.beginPath(); ctx.ellipse(x, 140 + (i % 3) * 50, 60, 18, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#a99be0'; for (let i = 0; i < 8; i++) { const x = ((i * 90 - g.cam * 0.5) % (W + 180) + W + 180) % (W + 180) - 90; ctx.beginPath(); ctx.moveTo(x - 70, H); ctx.lineTo(x, 300 + (i % 3) * 30); ctx.lineTo(x + 70, H); ctx.fill(); }
    for (const p of g.plats) { const x = p.x - g.cam; if (x > W || x + p.w < 0) continue; ctx.fillStyle = '#352d5c'; ctx.fillRect(x, TOP, p.w, H - TOP); ctx.fillStyle = '#4a3f78'; ctx.fillRect(x, TOP, p.w, 6); if (p.mv) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x + 4, TOP + 14, p.w - 8, 3); } ctx.fillStyle = '#e8536f'; ctx.fillRect(x + p.w / 2 - g.pz + 1, TOP, g.pz * 2 - 2, 5); }
    if (g.stickOld) { ctx.fillStyle = '#8a6440'; ctx.fillRect(g.stickOld.x - g.cam, TOP - 4, g.stickOld.len, 4); }
    const cur = g.plats[g.i], sx = cur.x + cur.w - g.cam; ctx.save(); ctx.translate(sx, TOP); ctx.rotate(g.state === 'fall' && !g.ok ? Math.min(Math.PI, g.ang + g.fall * 4) : g.ang); ctx.fillStyle = '#8a6440'; ctx.fillRect(-2, -g.stick, 4, g.stick); ctx.restore();
    const by = g.state === 'fall' ? TOP - 16 + g.fall * g.fall * 900 : TOP - 16 + (g.state === 'walk' ? Math.abs(Math.sin(g.run * 18)) * -3 : 0);
    bong(ctx, g.bx - g.cam, by, 15, { look: 1 });
    text(ctx, String(g.score), W / 2, 90, 46, '#fff', 'center', 900);
    if (g.state === 'idle' && g.i === 0) text(ctx, T('Giữ để kéo dài que', 'Hold to grow the stick'), W / 2, 200, 15, '#352d5c', 'center', 800);
  }
});
function addPlat(g) { g.i = g.i || 0; const last = g.plats[g.plats.length - 1], sc = g.score || 0, gap = rand(40 + Math.min(50, sc * 1.5), 160 + Math.min(70, sc * 2)), p = plat((last.bx ?? last.x) + last.w + gap + (last.mv || 0), sc); p.x = p.bx; g.plats.push(p); if (g.plats.length > 6) { g.plats.shift(); g.i--; } }
function release(g) { g.state = 'drop'; g.holding = false; }
