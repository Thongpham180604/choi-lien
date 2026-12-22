// Bắc Cầu Que – giữ để cây que dài ra, thả tay để nó đổ xuống làm cầu. Vừa khít thì Bông qua được, ngắn hay dài quá là rơi!
import { arcade, Hub, T, text, rand, bong } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let W = 360, H = 600, TOP = 400; const PX = 70, skyC = [];
function relay() { TOP = H - 200; skyC.length = 0; } // [w20] sân co giãn
function plat(x, sc = 0) { const w = rand(Math.max(16, 34 - sc * 0.4), Math.max(30, 84 - sc * 1.3)); return { x, w, bx: x, mv: sc >= 15 && Math.random() < Math.min(0.45, 0.15 + sc / 150) ? rand(18, 34) : 0, ph: rand(0, 6) }; }
arcade({
  modes: DIFF, defMode: 'default',
  fluid: { minH: 470, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  W, H, goal: 5,
  perks: [['wide', '🎯', 'Mắt tinh', 'Sharp eye', 'Vùng hoàn hảo rộng hơn', 'Wider perfect zone', 3, 50], ['slow', '🐢', 'Que chậm', 'Slow stick', 'Que dài ra chậm hơn 10%', 'Stick grows 10% slower', 2, 60], ['revive', '🪂', 'Dù cứu hộ', 'Parachute', 'Được cứu 1 lần khi rơi', 'Saved once when falling', 2, 150]],
  coins: (score) => score,
  sub: () => T('Giữ màn hình (hoặc Space) để kéo dài que, thả để đặt cầu', 'Hold the screen (or Space) to grow the stick, release to drop it'),
  init(mode, api) { const a = { x: PX - 50, w: 60 }, g = { k: DK[mode] || 1, dk: mode, pz: (5 + api.perk('wide') * 2) * (mode === 'easy' ? 1.5 : 1), gs: 1 - api.perk('slow') * 0.1, rev: api.perk('revive'), plats: [a], cam: a.x + a.w - PX, stick: 0, state: 'idle', ang: 0, bx: a.x + a.w - 14, score: 0, perfect: 0, run: 0, holding: false, fall: 0 }; addPlat(g); return g; },
  down(x, y, g) { if (g.state === 'idle') { g.state = 'grow'; g.holding = true; } },
  up(x, y, g) { if (g.state === 'grow') release(g); },
  key(c, g) { if (c === 'Space' && g.state === 'idle') { g.state = 'grow'; g.kb = true; } },
  update(dt, g, api) {
    g.mt = (g.mt || 0) + dt; const nxp = g.plats[g.i + 1]; if (nxp && nxp.mv && (g.state === 'idle' || g.state === 'grow')) { nxp.x = nxp.bx + Math.sin(g.mt * 1.6 + nxp.ph) * nxp.mv; }
    if (g.state === 'grow') { g.stick += 290 * g.gs * (g.k > 1.2 ? 1.15 + (g.dk === 'expert' ? Math.min(0.6, g.stick / 500) : 0) : g.k < 1 ? 0.85 : 1) * dt; if (g.stick > 560) g.stick = 560; if (g.kb && !api.held.has('Space')) { g.kb = false; release(g); } if (Math.floor(g.stick / 18) !== g.tk) { g.tk = Math.floor(g.stick / 18); Hub.sound.tone(300 + g.stick, 0.02, 'sine', 0.03); } }
    else if (g.state === 'drop') { g.ang += dt * 6.5; if (g.ang >= Math.PI / 2) { g.ang = Math.PI / 2; Hub.sound.tone(140, 0.08, 'square', 0.07); g.state = 'walk'; const cur = g.plats[g.i], nx = g.plats[g.i + 1], end = cur.x + cur.w + g.stick; g.ok = end >= nx.x && end <= nx.x + nx.w; g.target = g.ok ? nx.x + nx.w - 14 : end + 6;
        if (g.ok && Math.abs(end - (nx.x + nx.w / 2)) < g.pz) { g.perfect++; g.combo = (g.combo || 0) + 1; g.score += 1 + g.combo; api.P.text(nx.x + nx.w / 2 - g.cam, TOP - 30, T('Hoàn hảo! +', 'Perfect! +') + (1 + g.combo), '#ff5d7a', 18); api.P.ring(nx.x + nx.w / 2 - g.cam, TOP, '#fff', 40); api.P.burst(nx.x + nx.w / 2 - g.cam, TOP, '#ffd36b', 14, 160, 300); api.shake(3); Hub.vibrate && Hub.vibrate(20); Hub.sound.play('record'); if (g.combo >= 3) Hub.unlock('perfect3'); } else if (g.ok) { g.combo = 0; g.score++; } } }
    else if (g.state === 'walk') { g.bx += 210 * dt; g.run += dt; if (g.bx >= g.target) { g.bx = g.target; if (g.ok) { g.state = 'shift'; Hub.sound.play('bonus'); if (g.score >= 20) Hub.unlock('s20'); if (g.score >= 50) Hub.unlock('s50'); } else { g.state = 'fall'; Hub.sound.play('lose'); api.shake(6); Hub.vibrate && Hub.vibrate(60); } } }
    else if (g.state === 'shift') { const nx = g.plats[g.i + 1], want = nx.x + nx.w - PX; g.cam += (want - g.cam) * Math.min(1, dt * 7); if (Math.abs(want - g.cam) < 1) { g.cam = want; g.i++; g.stickOld = { x: g.plats[g.i - 1].x + g.plats[g.i - 1].w, len: g.stick }; g.stick = 0; g.ang = 0; addPlat(g); g.state = 'idle'; } }
    else if (g.state === 'fall') { g.fall += dt; if (g.fall > 0.6 && g.rev > 0) { g.rev--; g.fall = 0; g.state = 'idle'; g.stick = 0; g.ang = 0; const c = g.plats[g.i]; g.bx = c.x + c.w - 14; Hub.toast(T('🪂 Dù cứu hộ! Thử lại', '🪂 Parachute! Try again')); Hub.sound.play('bonus'); return; } if (g.fall > 0.9) api.end(g.score, { title: T('Bông rơi mất rồi!', 'Bông fell!'), lines: [T('Cú hoàn hảo: ', 'Perfect drops: ') + g.perfect] }); }
  },
  draw(ctx, g, api) {
    const SK = [['#ffd6e5', '#c9b8ff'], ['#bfe6ff', '#fff3e0'], ['#ffcf9e', '#e8708f'], ['#2b2550', '#5b4a8f']], si = Math.floor(g.score / 15) % SK.length; if (!skyC[si] || skyC[si].c !== ctx) { const sk = SK[si], gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, sk[0]); gr.addColorStop(1, sk[1]); skyC[si] = { g: gr, c: ctx }; } const sky = skyC[si].g; if (si === 3) { ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 30; i++) { const sx = ((i * 97 - g.cam * 0.05) % W + W) % W; ctx.fillRect(sx, (i * 53) % 280, 1.6, 1.6); } } if (si !== 3) { ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 6; i++) { const x = ((i * 140 - g.cam * 0.2) % (W + 200) + W + 200) % (W + 200) - 100; ctx.beginPath(); ctx.ellipse(x, 140 + (i % 3) * 50, 60, 18, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#a99be0'; for (let i = 0; i < 8; i++) { const x = ((i * 90 - g.cam * 0.5) % (W + 180) + W + 180) % (W + 180) - 90; ctx.beginPath(); ctx.moveTo(x - 70, H); ctx.lineTo(x, 300 + (i % 3) * 30); ctx.lineTo(x + 70, H); ctx.fill(); }
    for (const p of g.plats) { const x = p.x - g.cam; if (x > W || x + p.w < 0) continue;
      // cột đá: thân tối có vân, mép sáng bên trái, đỉnh có viền cỏ + vạch hoàn hảo phát sáng
      ctx.fillStyle = '#2f2752'; ctx.fillRect(x, TOP, p.w, H - TOP); ctx.fillStyle = '#3d3368'; ctx.fillRect(x, TOP, Math.min(6, p.w * 0.2), H - TOP); ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x + p.w - 4, TOP, 4, H - TOP);
      ctx.fillStyle = 'rgba(255,255,255,.06)'; for (let yy = TOP + 26; yy < H; yy += 34) ctx.fillRect(x + 3, yy, p.w - 6, 2);
      ctx.fillStyle = p.mv ? '#f2c14e' : '#5fcf8f'; ctx.beginPath(); ctx.roundRect(x - 2, TOP - 3, p.w + 4, 8, 3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, TOP - 2, p.w, 2);
      if (p.mv) { ctx.fillStyle = 'rgba(255,255,255,.55)'; for (const d of [-1, 1]) { ctx.beginPath(); const ax = x + p.w / 2 + d * (p.w / 2 + 8); ctx.moveTo(ax, TOP + 18); ctx.lineTo(ax - d * 6, TOP + 13); ctx.lineTo(ax - d * 6, TOP + 23); ctx.fill(); } }
      ctx.save(); ctx.shadowColor = '#ff5d7a'; ctx.shadowBlur = 8; ctx.fillStyle = '#ff5d7a'; ctx.fillRect(x + p.w / 2 - g.pz + 1, TOP - 3, g.pz * 2 - 2, 5); ctx.restore(); }
    if (g.stickOld) { ctx.fillStyle = '#7a5532'; ctx.fillRect(g.stickOld.x - g.cam, TOP - 5, g.stickOld.len, 5); ctx.fillStyle = '#b98a58'; ctx.fillRect(g.stickOld.x - g.cam, TOP - 5, g.stickOld.len, 2); }
    const cur = g.plats[g.i], sx = cur.x + cur.w - g.cam; ctx.save(); ctx.translate(sx, TOP); ctx.rotate(g.state === 'fall' && !g.ok ? Math.min(Math.PI, g.ang + g.fall * 4) : g.ang); ctx.fillStyle = '#7a5532'; ctx.fillRect(-2.5, -g.stick, 5, g.stick); ctx.fillStyle = '#c99a64'; ctx.fillRect(-2.5, -g.stick, 2, g.stick); if (g.state === 'grow') { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(0, -g.stick, 4 + Math.sin(g.mt * 20) * 1.5, 0, 7); ctx.fill(); } ctx.restore();
    const by = g.state === 'fall' ? TOP - 16 + g.fall * g.fall * 900 : TOP - 16 + (g.state === 'walk' ? Math.abs(Math.sin(g.run * 18)) * -3 : 0);
    bong(ctx, g.bx - g.cam, by, 15, { look: 1 });
    ctx.save(); ctx.font = '900 50px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(40,30,80,.25)'; ctx.strokeText(String(g.score), W / 2, 92); ctx.fillStyle = '#fff'; ctx.fillText(String(g.score), W / 2, 92); ctx.restore();
    if (g.combo >= 2) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.roundRect(W / 2 - 46, 106, 92, 24, 12); ctx.fill(); text(ctx, T('Hoàn hảo ×', 'Perfect ×') + g.combo, W / 2, 123, 13, '#fff', 'center', 900); }
    if (g.rev > 0) text(ctx, '🪂 ×' + g.rev, W - 14, 30, 14, '#352d5c', 'right', 800);
    if (g.state === 'idle' && g.i === 0) text(ctx, T('Giữ để kéo dài que', 'Hold to grow the stick'), W / 2, 200, 15, '#352d5c', 'center', 800);
  }
});
function addPlat(g) { g.i = g.i || 0; const last = g.plats[g.plats.length - 1], sc = (g.score || 0) * (g.k || 1) + ((g.k || 1) > 1.2 ? 6 : 0), gap = rand(40 + Math.min(50, sc * 1.5), 160 + Math.min(70, sc * 2)), p = plat((last.bx ?? last.x) + last.w + gap + (last.mv || 0), sc); p.x = p.bx; g.plats.push(p); if (g.plats.length > 6) { g.plats.shift(); g.i--; } }
function release(g) { g.state = 'drop'; g.holding = false; }
