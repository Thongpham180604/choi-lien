// Đá Luân Lưu – thay phiên làm cầu thủ sút và thủ môn. Người sút chọn góc, thủ môn đoán hướng bay người – cùng lúc và bí mật! 5 lượt mỗi bên, hòa thì đá tiếp tới khi phân thắng bại.
import { duel, Hub, T, text } from './duel.js';
const W = 360, H = 600, GX = 60, GW = 240, GY = H / 2 - 62, GH = 124;
const ZB = (i, k) => { const x = 30 + k * 104, y = i === 0 ? H - 108 : H - 108; return [x, y, 92, 64]; };
const zoneXY = (z) => [GX + 40 + (z % 3) * 80, GY + 34 + Math.floor(z / 3) * 56];
duel({
  W, H, split: 'tb', rounds: 1,
  hint: (mode) => (mode === 'duo' ? T('Sút: chạm 1 trong 6 góc · Bắt: chạm hướng bay người · P1: 1–6 / A S D · P2: 7 8 9 U I O / J K L', 'Kick: tap 1 of 6 spots · Keep: tap a dive · P1: 1–6 / A S D · P2: 7 8 9 U I O / J K L') : T('Sút: chạm 1 trong 6 góc · Bắt: chạm hướng bay', 'Kick: tap one of 6 spots · Keep: tap a dive')),
  init() { return { k: 0, goals: [0, 0], log: [[], []], phase: 'pick', shot: -1, dive: -1, t: 0, res: '' }; },
  round(g) { g.phase = 'pick'; g.shot = -1; g.dive = -1; g.t = 0; g.anim = 0; g.res = ''; g.cpuAt = 0.8 + Math.random() * 1.6; },
  key(c, g, api) { const sh = g.k % 2, kp = 1 - sh; const s0 = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 }, d0 = { KeyA: 0, KeyS: 1, KeyD: 2 }, s1 = { Digit7: 0, Digit8: 1, Digit9: 2, KeyU: 3, KeyI: 4, KeyO: 5 }, d1 = { KeyJ: 0, KeyK: 1, KeyL: 2 };
    const sm = sh === 0 ? s0 : s1, dm = kp === 0 ? d0 : d1; if (api.cpu() && sh === 1) { if (c in d0) choose(g, kp, d0[c]); return; } if (api.cpu() && kp === 1) { if (c in s0) choose(g, sh, s0[c]); return; } if (c in sm) choose(g, sh, sm[c]); if (c in dm) choose(g, kp, dm[c]); },
  update(dt, g, ctl, api) { g.t += dt; const sh = g.k % 2;
    if (g.phase === 'pick') {
      for (const i of [0, 1]) { const c = ctl[i]; if (!c.tap) continue; const p = i === 0 ? c.tap : { x: W - c.tap.x, y: H - c.tap.y }; if (i === sh) { for (let z = 0; z < 6; z++) { const r = [30 + (z % 3) * 104, H - 150 + Math.floor(z / 3) * 62, 92, 54]; if (p.x >= r[0] && p.x <= r[0] + r[2] && p.y >= r[1] && p.y <= r[1] + r[3]) choose(g, i, z); } } else { for (let d = 0; d < 3; d++) { const r = ZB(i, d); if (p.x >= r[0] && p.x <= r[0] + r[2] && p.y >= r[1] && p.y <= r[1] + r[3]) choose(g, i, d); } } }
      if (api.cpu() && g.t > g.cpuAt) { if (sh === 1 && g.shot < 0) g.shot = Math.floor(Math.random() * 6); if (sh === 0 && g.dive < 0) g.dive = Math.random() < 0.3 && g.log[0].length ? g.log[0][g.log[0].length - 1] % 3 : Math.floor(Math.random() * 3); }
      if ((g.shot >= 0 && g.dive >= 0) || g.t > 5) { if (g.shot < 0) g.shot = 4; if (g.dive < 0) g.dive = 1; g.phase = 'kick'; g.t = 0;
        const col = g.shot % 3, top = g.shot < 3; let goal = col !== g.dive; if (!goal && top && col !== 1) goal = Math.random() < 0.45; if (!goal && top && col === 1) goal = Math.random() < 0.15; if (goal && top && Math.random() < 0.1) { goal = false; g.res = 'miss'; }
        g.scored = goal; if (!g.res) g.res = goal ? 'goal' : 'save'; g.log[sh].push(g.shot); Hub.sound.tone(200, 0.08, 'square', 0.1); } return; }
    if (g.phase === 'kick' && g.t > 1.1) { g.phase = 'done'; const sh2 = g.k % 2; if (g.scored) { g.goals[sh2]++; api.P.burst(W / 2, H / 2, '#f2c14e', 30, 200, 100); Hub.sound.play('bonus'); if (api.cpu() && sh2 === 0 && g.shot < 3 && g.shot !== 1) Hub.unlock('corner'); } else if (api.cpu() && sh2 === 1 && g.res === 'save') Hub.unlock('save');
      g.k++; const n0 = Math.ceil(g.k / 2), n1 = Math.floor(g.k / 2), left0 = Math.max(0, 5 - n0), left1 = Math.max(0, 5 - n1);
      let win = -1; if (g.k <= 10) { if (g.goals[0] > g.goals[1] + left1) win = 0; else if (g.goals[1] > g.goals[0] + left0) win = 1; } if (g.k >= 10 && g.k % 2 === 0 && g.goals[0] !== g.goals[1]) win = g.goals[0] > g.goals[1] ? 0 : 1;
      const msg = (g.scored ? T('VÀO! ', 'GOAL! ') : g.res === 'miss' ? T('Ra ngoài! ', 'Wide! ') : T('Cản phá! ', 'Saved! ')) + g.goals[0] + ' – ' + g.goals[1];
      if (win >= 0) api.point(win, msg); else api.tie(msg); }
  },
  ai() { return { x: 0, y: 0, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    ctx.fillStyle = '#7fcf8e'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#8bd89a'; for (let y = 0; y < H; y += 60) ctx.fillRect(0, y, W, 30);
    const sh = g.k % 2;
    // khung thành ở giữa
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(GX, GY, GW, GH); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = GX; x <= GX + GW; x += 16) { ctx.moveTo(x, GY); ctx.lineTo(x, GY + GH); } for (let y = GY; y <= GY + GH; y += 16) { ctx.moveTo(GX, y); ctx.lineTo(GX + GW, y); } ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.strokeRect(GX, GY, GW, GH);
    // thủ môn
    const kick = g.phase !== 'pick', kd = kick ? Math.min(1, g.t / 0.35) : 0, kx = W / 2 + (kick ? (g.dive - 1) * 80 * kd : Math.sin(t * 3) * 10), ky = GY + GH - 30 - (kick && g.dive !== 1 ? 16 * kd : 0);
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(kick ? (g.dive - 1) * 1.2 * kd : 0); ctx.fillStyle = sh === 0 ? '#e8536f' : '#7b68c8'; ctx.beginPath(); ctx.roundRect(-14, -10, 28, 40, 8); ctx.fill(); ctx.fillStyle = '#ffe0c8'; ctx.beginPath(); ctx.arc(0, -20, 12, 0, 7); ctx.fill(); ctx.strokeStyle = sh === 0 ? '#e8536f' : '#7b68c8'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-30, -24); ctx.moveTo(12, -4); ctx.lineTo(30, -24); ctx.stroke(); ctx.lineCap = 'butt'; ctx.restore();
    // bóng
    let bx = W / 2, by = GY + GH + 60, br = 11; if (kick) { const [tx, ty] = zoneXY(g.shot), k = Math.min(1, g.t / 0.4), ox = g.res === 'miss' ? (g.shot % 3 - 1) * 40 + 30 : 0, oy = g.res === 'miss' ? -50 : 0, saved = g.res === 'save' && k >= 1; bx = W / 2 + (tx + ox - W / 2) * k; by = by + (ty + oy - by) * k; br = 11 - 3 * k; if (saved) { bx += (g.t - 0.4) * 120 * (g.dive - 1 || 1); by += (g.t - 0.4) * 160; } }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(bx, by, br * 0.35, 0, 7); ctx.fill();
    // bảng điểm
    for (const i of [0, 1]) { const y = i === 0 ? H / 2 + 108 : H / 2 - 100; ctx.save(); if (i === 1) { ctx.translate(W / 2, y); ctx.rotate(Math.PI); ctx.translate(-W / 2, -y); }
      const res = []; let kk = 0; for (let n = 0; n < g.k; n++) if (n % 2 === i) res.push(n); for (let n = 0; n < Math.max(5, res.length); n++) { const idx = res[n]; ctx.fillStyle = idx === undefined ? 'rgba(255,255,255,.4)' : '#fff'; ctx.beginPath(); ctx.arc(W / 2 - 60 + n * 30, y, 9, 0, 7); ctx.fill(); } void kk;
      text(ctx, api.name(i) + ': ' + g.goals[i], 14, y + 5, 13, '#1f5a35', 'left', 900); ctx.restore(); }
    // nút chọn
    if (g.phase === 'pick' && api.state === 'play') for (const i of [0, 1]) { if (api.cpu() && i === 1) continue; ctx.save(); if (i === 1) { ctx.translate(W, H); ctx.rotate(Math.PI); }
      if (i === sh) { text(ctx, T('Bạn SÚT – chọn góc', 'You KICK – pick a spot'), W / 2, H - 162, 14, '#1f5a35', 'center', 900); const lab = ['↖', '⬆', '↗', '↙', '⬇', '↘'];
        for (let z = 0; z < 6; z++) { const r = [30 + (z % 3) * 104, H - 150 + Math.floor(z / 3) * 62, 92, 54], on = g.shot === z; ctx.fillStyle = on ? '#7b68c8' : '#fff'; ctx.beginPath(); ctx.roundRect(...r, 12); ctx.fill(); text(ctx, lab[z], r[0] + 46, r[1] + 36, 24, on ? '#fff' : '#352d5c', 'center', 900); } }
      else { text(ctx, T('Bạn BẮT – đoán hướng bay', 'You KEEP – guess the dive'), W / 2, H - 126, 14, '#1f5a35', 'center', 900); const lab = [T('← Trái', '← Left'), T('Giữa', 'Middle'), T('Phải →', 'Right →')];
        for (let d = 0; d < 3; d++) { const r = ZB(i, d), on = g.dive === d; ctx.fillStyle = on ? '#e8536f' : '#fff'; ctx.beginPath(); ctx.roundRect(...r, 14); ctx.fill(); text(ctx, lab[d], r[0] + 46, r[1] + 38, 15, on ? '#fff' : '#352d5c', 'center', 900); } }
      if ((i === sh ? g.shot : g.dive) >= 0) text(ctx, T('✓ Đã chọn – chờ đối thủ', '✓ Locked in – waiting'), W / 2, H - 12, 12, '#1f5a35', 'center', 800);
      ctx.restore(); }
  }
});
function choose(g, i, v) { if (g.phase !== 'pick') return; const sh = g.k % 2; if (i === sh) { if (g.shot < 0) { g.shot = v; Hub.sound.tone(520, 0.04, 'sine', 0.06); } } else if (g.dive < 0) { g.dive = v; Hub.sound.tone(440, 0.04, 'sine', 0.06); } }
