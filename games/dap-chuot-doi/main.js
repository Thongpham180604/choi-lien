// Đập Chuột Tranh Tài – mỗi người một vườn 9 hang, chuột thò lên cùng lúc ở cả hai bên. Ai đập nhanh hơn được điểm; chuột vàng +3, chuột ôm bom −2. Mỗi hiệp 30 giây, chuột càng lúc càng nhanh.
import { duel, Hub, T, icon } from './duel.js';
function mallet(ctx, x, y, a, col) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.roundRect(-2.5, -2, 5, 30, 2); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(-14, -12, 28, 14, 5); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-12, -10, 24, 3); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(-14, -12, 4, 14); ctx.fillRect(10, -12, 4, 14); ctx.restore(); }
const W = 360, H = 600, DUR = 30, K1 = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC'], K2 = ['KeyU', 'KeyI', 'KeyO', 'KeyJ', 'KeyK', 'KeyL', 'KeyM', 'Comma', 'Period'], NP = ['Numpad7', 'Numpad8', 'Numpad9', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad1', 'Numpad2', 'Numpad3'];
const hole = (i, k) => { const x = W / 2 + ((k % 3) - 1) * 104, y = H * 0.75 + (((k / 3) | 0) - 1) * 78 + 4; return i ? [W - x, H - y] : [x, y]; };
function whack(g, i, k, api) { const m = g.m[i][k]; g.ham[i] = { k, t: 0.15 }; if (!m || m.hit) { api.sound.tone(180, 0.04, 'triangle', 0.04); return; } m.hit = true; const [x, y] = hole(i, k);
  if (m.kind === 'bomb') { g.sc[i] -= 2; api.P.burst(x, y, '#352d5c', 20, 160, 0); api.sound.tone(120, 0.15, 'sawtooth', 0.08); Hub.vibrate && Hub.vibrate(60); }
  else { const v = m.kind === 'gold' ? 3 : 1; g.sc[i] += v; api.P.burst(x, y, m.kind === 'gold' ? '#f2c14e' : '#c98a52', 12, 140, 0); api.sound.tone(m.kind === 'gold' ? 1100 : 620 + Math.random() * 80, 0.06, 'square', 0.07); if (i === 0 && api.cpu()) { g.combo = (g.combo || 0) + 1; if (g.combo >= 15) Hub.unlock('combo'); } } }
function mole(ctx, x, y, up, kind, hit) { if (up <= 0) return; const h = 30 * up; ctx.save(); ctx.beginPath(); ctx.rect(x - 30, y - 60, 60, 60); ctx.clip(); const yy = y + 4 - h;
  ctx.fillStyle = kind === 'gold' ? '#f2c14e' : '#a8774e'; ctx.beginPath(); ctx.ellipse(x, yy + 10, 20, 24, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f6d9b8'; ctx.beginPath(); ctx.ellipse(x, yy + 14, 11, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#352d5c'; if (hit) { ctx.font = '900 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('× ×', x, yy + 2); } else { ctx.beginPath(); ctx.arc(x - 7, yy, 2.6, 0, 7); ctx.arc(x + 7, yy, 2.6, 0, 7); ctx.fill(); } ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x, yy + 10, 3, 0, 7); ctx.fill();
  if (kind === 'bomb') { ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x + 15, yy + 22, 10, 0, 7); ctx.fill(); ctx.strokeStyle = '#f29c3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 18, yy + 12); ctx.lineTo(x + 22, yy + 6); ctx.stroke(); }
  ctx.restore(); }
duel({
  W, H, split: 'tb', rounds: 2,
  hint: (m) => (m === 'duo' ? T('Chạm chuột trong vườn của bạn · P1 phím Q W E / A S D / Z X C · P2 U I O / J K L / M , .', 'Tap the moles in your garden · P1 keys Q W E / A S D / Z X C · P2 U I O / J K L / M , .') : T('Chạm chuột trong vườn phía dưới (hoặc phím Q…C / bàn số) · né chuột ôm bom!', 'Tap moles in the bottom garden (or keys Q…C / numpad) · avoid bomb moles!')),
  init: () => ({ m: [[], []], sc: [0, 0], ham: [null, null], t: 0 }),
  round(g) { g.t = 0; g.sc = [0, 0]; g.m = [Array(9).fill(null), Array(9).fill(null)]; g.next = 0.8; g.ai = []; g.combo = 0; },
  key(c, g, api) { let k = K1.indexOf(c); if (k < 0 && api.cpu()) k = NP.indexOf(c); if (k >= 0) return whack(g, 0, k, api); if (!api.cpu()) { k = K2.indexOf(c); if (k >= 0) whack(g, 1, k, api); } },
  update(dt, g, ctl, api) { g.lv = api.lv; g.t += dt;
    for (let i = 0; i < 2; i++) { const c = ctl[i]; if (c.tap) { let best = -1, bd = 46 * 46; for (let k = 0; k < 9; k++) { const [x, y] = hole(i, k), d = (x - c.tap.x) ** 2 + (y - 14 - c.tap.y) ** 2; if (d < bd) { bd = d; best = k; } } if (best >= 0) whack(g, i, best, api); } if (g.ham[i]) { g.ham[i].t -= dt; if (g.ham[i].t <= 0) g.ham[i] = null; } }
    const speed = 1 + g.t / 22; g.next -= dt; if (g.next <= 0) { g.next = (0.55 + Math.random() * 0.5) / speed; const free = [...Array(9).keys()].filter((k) => !g.m[0][k] && !g.m[1][k]);
      if (free.length) { const k = free[Math.floor(Math.random() * free.length)], r = Math.random(), kind = r < 0.1 ? 'gold' : r < 0.24 ? 'bomb' : 'n', life = 1.05 / speed + 0.25; for (let i = 0; i < 2; i++) g.m[i][k] = { kind, t: 0, life, hit: false };
        if (api.cpu()) { const lv = g.lv || 1, react = 0.62 - lv * 0.035 + Math.random() * 0.25, miss = kind === 'bomb' ? 0.8 + lv * 0.015 : 0.22 - lv * 0.018; if (Math.random() > miss) g.ai.push({ k, at: react }); } } }
    for (let i = 0; i < 2; i++) for (let k = 0; k < 9; k++) { const m = g.m[i][k]; if (!m) continue; m.t += dt; if (m.t > m.life + (m.hit ? -0.4 * m.life + 0.25 : 0)) { if (i === 0 && !m.hit && m.kind !== 'bomb') g.combo = 0; g.m[i][k] = null; } }
    if (api.cpu()) for (const a of g.ai) { a.at -= dt; if (a.at <= 0 && !a.done) { a.done = true; whack(g, 1, a.k, api); } } g.ai = g.ai.filter((a) => !a.done);
    if (g.t >= DUR) { if (g.sc[0] === g.sc[1]) return api.tie(T('Hòa ', 'Tie ') + g.sc[0] + ' – ' + g.sc[1]); const w = g.sc[0] > g.sc[1] ? 0 : 1; if (api.cpu() && w === 0 && g.sc[0] >= 40) Hub.unlock('forty'); return api.point(w, g.sc[w] + ' – ' + g.sc[1 - w]); } },
  ai: () => ({ x: 0, y: 0, a: false }),
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    for (let y = 0, k = 0; y < H; y += 25, k++) { ctx.fillStyle = y < H / 2 ? (k % 2 ? '#f4b4c4' : '#f0a9bb') : (k % 2 ? '#9fd49a' : '#94cc8f'); ctx.fillRect(0, y, W, 25); }
    ctx.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 36; k++) { const x = (k * 89) % W, y = (k * 151) % H; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.arc(x + 4, y + 2, 1.6, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#c8a070'; ctx.fillRect(0, H / 2 - 5, W, 10); ctx.fillStyle = '#a87e50'; for (let x = 6; x < W; x += 22) ctx.fillRect(x, H / 2 - 9, 7, 18); // hàng rào giữa hai vườn
    for (let i = 0; i < 2; i++) { for (let k = 0; k < 9; k++) { const [x, y] = hole(i, k); ctx.save(); ctx.translate(x, y); if (i) ctx.rotate(Math.PI); ctx.fillStyle = 'rgba(110,70,40,.55)'; ctx.beginPath(); ctx.ellipse(0, 1, 36, 15, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#3a2a3e'; ctx.beginPath(); ctx.ellipse(0, 0, 30, 11, 0, 0, 7); ctx.fill();
        const m = g.m[i][k]; if (m) { const up = Math.min(1, m.t * 8, (m.life - m.t) * 6 + (m.hit ? 0.6 : 0)); mole(ctx, 0, 0, Math.max(0, up), m.kind, m.hit); }
        ctx.fillStyle = i ? '#e392a7' : '#7cbf77'; ctx.beginPath(); ctx.ellipse(0, 6, 32, 8, 0, 0, Math.PI); ctx.fill(); if (g.ham[i] && g.ham[i].k === k) { const p = Math.max(0, g.ham[i].t / 0.15); mallet(ctx, 22, -14, -0.4 - p * 0.9, i ? '#e8536f' : '#7b68c8'); if (p < 0.6) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); for (let j = 0; j < 5; j++) { const a = Math.PI + j * 0.78; ctx.moveTo(Math.cos(a) * 20, -14 + Math.sin(a) * 8); ctx.lineTo(Math.cos(a) * 30, -14 + Math.sin(a) * 13); } ctx.stroke(); } } ctx.restore(); }
      ctx.save(); ctx.translate(W / 2, i ? H / 2 - 34 : H / 2 + 34); if (i) ctx.rotate(Math.PI); ctx.font = '900 28px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = i ? '#b8384f' : '#4a3a9a'; ctx.fillText(String(g.sc[i]), 0, 0); ctx.font = '800 12px system-ui'; ctx.fillStyle = 'rgba(53,45,92,.7)'; const left = Math.max(0, Math.ceil(DUR - g.t)); icon(ctx, 'clock', 60, 1, 7, { c: left <= 5 ? '#e8536f' : '#6c58bf' }); ctx.textAlign = 'left'; ctx.fillText(String(left), 72, 2); ctx.restore(); }
  }
});
