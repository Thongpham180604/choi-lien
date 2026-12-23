// Đá Luân Lưu – thay phiên làm cầu thủ sút và thủ môn. Người sút chọn góc, thủ môn đoán hướng bay người – cùng lúc và bí mật! 5 lượt mỗi bên, hòa thì đá tiếp tới khi phân thắng bại.
import { duel, Hub, T, text } from './duel.js';
const W = 360, H = 600, GX = 60, GW = 240, GY = H / 2 - 62, GH = 124;
const ZB = (i, k) => { const x = 30 + k * 104, y = i === 0 ? H - 108 : H - 108; return [x, y, 92, 64]; };
const zoneXY = (z) => [GX + 40 + (z % 3) * 80, GY + 34 + Math.floor(z / 3) * 56];
duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  W, H, split: 'tb', rounds: 1, countIn: 0.8, tieT: 1.1,
  hint: (mode) => (mode === 'duo' ? T('Sút: chạm 1 trong 6 góc · Bắt: chạm hướng bay người · P1: 1–6 / A S D · P2: 7 8 9 U I O / J K L', 'Kick: tap 1 of 6 spots · Keep: tap a dive · P1: 1–6 / A S D · P2: 7 8 9 U I O / J K L') : T('Sút: chạm 1 trong 6 góc · Bắt: chạm hướng bay', 'Kick: tap one of 6 spots · Keep: tap a dive')),
  init() { return { k: 0, goals: [0, 0], log: [[], []], hist: [[], []], dives: [[], []], phase: 'pick', shot: -1, dive: -1, t: 0, res: '' }; },
  round(g) { g.hit = false; g.phase = 'pick'; g.shot = -1; g.dive = -1; g.t = 0; g.anim = 0; g.res = ''; g.cpuAt = 0.8 + Math.random() * 1.6; },
  // [w25] online: khách bấm phím của P1; góc sút / hướng bay của đối thủ được giấu tới lúc sút
  net: { keys: { Digit1: 'Digit7', Digit2: 'Digit8', Digit3: 'Digit9', Digit4: 'KeyU', Digit5: 'KeyI', Digit6: 'KeyO', KeyA: 'KeyJ', KeyS: 'KeyK', KeyD: 'KeyL' },
    mask: (g, me) => (g.phase !== 'pick' ? g : me === g.k % 2 ? (g.dive >= 0 ? { ...g, dive: 9 } : g) : g.shot >= 0 ? { ...g, shot: 9 } : g) },
  key(c, g, api) { const sh = g.k % 2, kp = 1 - sh; const s0 = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5 }, d0 = { KeyA: 0, KeyS: 1, KeyD: 2 }, s1 = { Digit7: 0, Digit8: 1, Digit9: 2, KeyU: 3, KeyI: 4, KeyO: 5 }, d1 = { KeyJ: 0, KeyK: 1, KeyL: 2 };
    const sm = sh === 0 ? s0 : s1, dm = kp === 0 ? d0 : d1; if (api.cpu() && sh === 1) { if (c in d0) choose(g, kp, d0[c]); return; } if (api.cpu() && kp === 1) { if (c in s0) choose(g, sh, s0[c]); return; } if (c in sm) choose(g, sh, sm[c]); if (c in dm) choose(g, kp, dm[c]); },
  update(dt, g, ctl, api) { g.t += dt; const sh = g.k % 2;
    if (g.phase === 'pick') {
      for (const i of [0, 1]) { const c = ctl[i]; if (!c.tap) continue; const p = i === 0 ? c.tap : { x: W - c.tap.x, y: H - c.tap.y }; if (i === sh) { for (let z = 0; z < 6; z++) { const [zx, zy] = zoneXY(z); if (Math.abs(p.x - zx) < 40 && Math.abs(p.y - zy) < 28) choose(g, i, z); }
          for (let z = 0; z < 6; z++) { const r = [30 + (z % 3) * 104, H - 150 + Math.floor(z / 3) * 62, 92, 54]; if (p.x >= r[0] && p.x <= r[0] + r[2] && p.y >= r[1] && p.y <= r[1] + r[3]) choose(g, i, z); } } else { for (let d = 0; d < 3; d++) { const r = ZB(i, d); if (p.x >= r[0] && p.x <= r[0] + r[2] && p.y >= r[1] && p.y <= r[1] + r[3]) choose(g, i, d); } } }
      if (api.cpu() && g.t > g.cpuAt) { const lv = api.lv || 1, fav = (arr) => { const c = [0, 0, 0]; for (const v of arr) c[v]++; return c.indexOf(Math.max(...c)); };
        // máy bậc cao đọc thói quen của bạn: thủ môn đoán góc bạn hay sút, cầu thủ sút tránh hướng bạn hay bay
        if (sh === 1 && g.shot < 0) { let col = Math.floor(Math.random() * 3); if (g.dives[0].length >= 2 && Math.random() < 0.1 + lv * 0.05) { const f = fav(g.dives[0]); col = (f + 1 + Math.floor(Math.random() * 2)) % 3; } g.shot = col + (Math.random() < 0.5 ? 0 : 3); }
        if (sh === 0 && g.dive < 0) g.dive = g.log[0].length >= 2 && Math.random() < 0.12 + lv * 0.045 ? fav(g.log[0].map((z) => z % 3)) : Math.floor(Math.random() * 3); }
      if ((g.shot >= 0 && g.dive >= 0) || g.t > 5) { if (g.shot < 0) g.shot = 4; if (g.dive < 0) g.dive = 1; g.phase = 'kick'; g.t = 0;
        const col = g.shot % 3, top = g.shot < 3; let goal = col !== g.dive; if (!goal && top && col !== 1) goal = Math.random() < 0.45; if (!goal && top && col === 1) goal = Math.random() < 0.15; if (goal && top && Math.random() < 0.1) { goal = false; g.res = 'miss'; }
        g.scored = goal; if (!g.res) g.res = goal ? 'goal' : 'save'; g.log[sh].push(g.shot); g.dives[1 - sh].push(g.dive); g.hist[sh].push(goal); Hub.sound.tone(200, 0.08, 'square', 0.1); } return; }
    if (g.phase === 'kick' && g.t > 0.42 && !g.hit) { g.hit = true; if (g.res === 'goal') { Hub.sound.tone(140, 0.18, 'sawtooth', 0.12); Hub.vibrate && Hub.vibrate(30); api.P.burst(zoneXY(g.shot)[0], zoneXY(g.shot)[1], '#ffffff', 14, 120, 200); } else if (g.res === 'save') { Hub.sound.tone(260, 0.1, 'square', 0.1); api.P.burst(zoneXY(g.shot)[0], zoneXY(g.shot)[1], '#f2c14e', 10, 100, 150); } }
    if (g.phase === 'kick' && g.t > 1.25) { g.phase = 'done'; const sh2 = g.k % 2; if (g.scored) { g.goals[sh2]++; api.P.burst(W / 2, H / 2, '#f2c14e', 30, 200, 100); Hub.sound.play('bonus'); if (api.cpu() && sh2 === 0 && g.shot < 3 && g.shot !== 1) Hub.unlock('corner'); } else if (api.cpu() && sh2 === 1 && g.res === 'save') Hub.unlock('save');
      g.k++; const n0 = Math.ceil(g.k / 2), n1 = Math.floor(g.k / 2), left0 = Math.max(0, 5 - n0), left1 = Math.max(0, 5 - n1);
      let win = -1; if (g.k <= 10) { if (g.goals[0] > g.goals[1] + left1) win = 0; else if (g.goals[1] > g.goals[0] + left0) win = 1; } if (g.k >= 10 && g.k % 2 === 0 && g.goals[0] !== g.goals[1]) win = g.goals[0] > g.goals[1] ? 0 : 1;
      const msg = (g.scored ? T('VÀO! ', 'GOAL! ') : g.res === 'miss' ? T('Ra ngoài! ', 'Wide! ') : T('Cản phá! ', 'Saved! ')) + g.goals[0] + ' – ' + g.goals[1];
      if (win >= 0) api.point(win, msg); else api.tie(msg); }
  },
  ai() { return { x: 0, y: 0, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t, api) {
    { const sc = Math.min(3, Math.max(1, ctx.getTransform().a)); if (!BG || BG.sc !== sc) BG = pitch(ctx); }
    ctx.drawImage(BG, 0, 0, W, H);
    const sh = g.k % 2, kick = g.phase !== 'pick', kd = kick ? Math.min(1, g.t / 0.35) : 0, bk = kick ? Math.min(1, g.t / 0.4) : 0;
    // lưới phồng khi bóng vào
    const bulge = kick && g.res === 'goal' && g.t > 0.4 ? Math.max(0, 1 - (g.t - 0.4) * 2.2) * 9 : 0, [bzx, bzy] = kick ? zoneXY(g.shot) : [0, 0];
    ctx.fillStyle = 'rgba(30,60,40,.38)'; ctx.fillRect(GX, GY, GW, GH);
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = GX; x <= GX + GW; x += 15) for (let y = GY; y < GY + GH; y += 6) { const d = Math.hypot(x - bzx, y - bzy), off = bulge * Math.max(0, 1 - d / 70); if (y === GY) ctx.moveTo(x, y); ctx.lineTo(x + (x - bzx) / (d + 1) * off, y + 6 + (y - bzy) / (d + 1) * off); }
    for (let y = GY; y <= GY + GH; y += 15) { ctx.moveTo(GX, y); ctx.lineTo(GX + GW, y); } ctx.stroke();
    // vùng góc mục tiêu (chỉ người sút thấy, khi đang chọn)
    const meShoot = !api.cpu() || sh === 0;
    if (g.phase === 'pick' && api.state === 'play' && meShoot) for (let z = 0; z < 6; z++) { const [zx, zy] = zoneXY(z), on = g.shot === z, pu = on ? 1 : 0.85 + 0.15 * Math.sin(t * 4 + z); ctx.strokeStyle = on ? '#f2c14e' : 'rgba(255,255,255,.75)'; ctx.lineWidth = on ? 3.5 : 2; ctx.setLineDash(on ? [] : [5, 5]); ctx.beginPath(); ctx.arc(zx, zy, 17 * pu, 0, 7); ctx.stroke(); ctx.setLineDash([]); if (on) { ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.fill(); } }
    // cột dọc + xà ngang có khối
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(GX - 4, GY + GH, GW + 8, 6);
    ctx.fillStyle = '#d9dde8'; ctx.fillRect(GX - 6, GY - 6, 7, GH + 6); ctx.fillRect(GX + GW - 1, GY - 6, 7, GH + 6); ctx.fillRect(GX - 6, GY - 7, GW + 12, 7);
    ctx.fillStyle = '#fff'; ctx.fillRect(GX - 6, GY - 7, 4, GH + 7); ctx.fillRect(GX + GW - 1, GY - 7, 4, GH + 7); ctx.fillRect(GX - 6, GY - 7, GW + 12, 3.5);
    // thủ môn
    const kc = sh === 0 ? ['#e8536f', '#b8384f'] : ['#7b68c8', '#5a48a8'], kx = W / 2 + (kick ? (g.dive - 1) * 80 * kd : Math.sin(t * 3) * 10), ky = GY + GH - 30 - (kick && g.dive !== 1 ? 16 * kd : 0) - (kick && g.dive === 1 ? 10 * Math.sin(kd * Math.PI) : 0);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(kx, GY + GH + 2, 20, 5, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(kx, ky); ctx.rotate(kick ? (g.dive - 1) * 1.2 * kd : 0);
    ctx.strokeStyle = '#2f2a48'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 24); ctx.lineTo(-9, 40); ctx.moveTo(7, 24); ctx.lineTo(9, 40); ctx.stroke();
    ctx.fillStyle = kc[1]; ctx.beginPath(); ctx.roundRect(-15, -10, 30, 38, 9); ctx.fill(); ctx.fillStyle = kc[0]; ctx.beginPath(); ctx.roundRect(-15, -10, 30, 32, 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = '900 13px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText('1', 0, 11);
    const arm = kick ? -34 : -24 + Math.sin(t * 6) * 3; ctx.strokeStyle = kc[0]; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(-30, arm); ctx.moveTo(12, -4); ctx.lineTo(30, arm); ctx.stroke();
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(-31, arm - 2, 6.5, 0, 7); ctx.arc(31, arm - 2, 6.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe0c8'; ctx.beginPath(); ctx.arc(0, -21, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#3d2c22'; ctx.beginPath(); ctx.arc(0, -24, 12, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2f2a48'; ctx.beginPath(); ctx.arc(-4, -19, 1.8, 0, 7); ctx.arc(4, -19, 1.8, 0, 7); ctx.fill(); ctx.lineCap = 'butt'; ctx.restore();
    // bóng: bay theo đường cong, nhỏ dần (xa dần), có bóng đổ và vệt
    const by0 = GY + GH + 64; let bx = W / 2, by = by0, br = 11, lift = 0;
    if (kick) { const [tx, ty] = zoneXY(g.shot), ox = g.res === 'miss' ? (g.shot % 3 - 1) * 40 + 30 : 0, oy = g.res === 'miss' ? -50 : 0, saved = g.res === 'save' && bk >= 1, e = 1 - (1 - bk) * (1 - bk); bx = W / 2 + (tx + ox - W / 2) * e + Math.sin(bk * Math.PI) * (g.shot % 3 - 1) * 18; by = by0 + (ty + oy - by0) * e; br = 11 - 3.5 * e; lift = Math.sin(bk * Math.PI) * 14; if (saved) { bx += (g.t - 0.4) * 120 * (g.dive - 1 || 1); by += (g.t - 0.4) * 160; }
      if (bk < 1) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = br * 1.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - (tx - W / 2) * 0.08, by + 22); ctx.stroke(); ctx.lineCap = 'butt'; } }
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(bx + lift * 0.3, by + br + lift * 0.4, br, br * 0.35, 0, 0, 7); ctx.fill();
    ball(ctx, bx, by, br, kick ? g.t * 14 : 0);
    // bảng điểm: chấm xanh = vào, đỏ = trượt
    for (const i of [0, 1]) { const y = i === 0 ? H / 2 + 108 : H / 2 - 100; ctx.save(); if (i === 1) { ctx.translate(W / 2, y); ctx.rotate(Math.PI); ctx.translate(-W / 2, -y); }
      const hs = g.hist[i], n = Math.max(5, hs.length), sp = Math.min(30, 150 / n * 5 / 5), x0 = W / 2 - 40;
      ctx.fillStyle = 'rgba(20,60,35,.35)'; ctx.beginPath(); ctx.roundRect(8, y - 15, W - 16, 30, 15); ctx.fill();
      for (let k = 0; k < n; k++) { const v = hs[k], cx = x0 + k * Math.min(sp, (W - x0 - 20) / n); ctx.fillStyle = v === undefined ? 'rgba(255,255,255,.35)' : v ? '#3fd38a' : '#e8536f'; ctx.beginPath(); ctx.arc(cx, y, 8, 0, 7); ctx.fill(); if (v !== undefined) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2; ctx.beginPath(); if (v) { ctx.moveTo(cx - 3.5, y); ctx.lineTo(cx - 1, y + 3); ctx.lineTo(cx + 4, y - 3); } else { ctx.moveTo(cx - 3, y - 3); ctx.lineTo(cx + 3, y + 3); ctx.moveTo(cx + 3, y - 3); ctx.lineTo(cx - 3, y + 3); } ctx.stroke(); } }
      text(ctx, api.name(i) + ' ' + g.goals[i], 18, y + 5, 13, '#fff', 'left', 900); ctx.restore(); }
    if (kick && g.t > 0.45 && g.t < 1.25) { const msg = g.res === 'goal' ? T('VÀO!', 'GOAL!') : g.res === 'save' ? T('CẢN PHÁ!', 'SAVED!') : T('RA NGOÀI!', 'WIDE!'), k = Math.min(1, (g.t - 0.45) * 6); ctx.save(); ctx.translate(W / 2, GY - 34); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); ctx.font = '900 34px "Be Vietnam Pro",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(20,40,30,.7)'; ctx.strokeText(msg, 0, 12); ctx.fillStyle = g.res === 'goal' ? '#f2c14e' : '#fff'; ctx.fillText(msg, 0, 12); ctx.restore(); }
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
let BG = null;
// sân cỏ vẽ sẵn một lần (sọc cắt cỏ, vạch vòng cấm, chấm phạt đền)
function pitch(ctx) {
  const sc = Math.min(3, Math.max(1, ctx.getTransform().a)), c = document.createElement('canvas'); c.width = W * sc; c.height = H * sc; const x = c.getContext('2d'); c.sc = sc; x.scale(sc, sc);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5fb873'); g.addColorStop(0.5, '#7fcf8e'); g.addColorStop(1, '#5fb873'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(255,255,255,.07)'; for (let y = 0; y < H; y += 60) x.fillRect(0, y, W, 30);
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; x.strokeRect(20, GY + GH - 2, W - 40, 150); x.strokeRect(GX - 20, GY + GH - 2, GW + 40, 64);
  x.beginPath(); x.arc(W / 2, GY + GH + 150, 50, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
  x.strokeRect(20, GY - 148, W - 40, 150);
  x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(W / 2, GY + GH + 64, 3.5, 0, 7); x.fill();
  const v = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,30,10,.25)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  return c;
}
function ball(ctx, x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.clip(); ctx.rotate(rot);
  ctx.fillStyle = '#2f2a48'; ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; ctx.lineTo(Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38); } ctx.fill();
  for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57 + 0.63; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, r * 0.36, 0, 7); ctx.fill(); }
  ctx.rotate(-rot); const hl = ctx.createRadialGradient(-r * 0.4, -r * 0.4, 0, 0, 0, r); hl.addColorStop(0, 'rgba(255,255,255,.5)'); hl.addColorStop(0.6, 'rgba(255,255,255,0)'); hl.addColorStop(1, 'rgba(40,30,80,.3)'); ctx.fillStyle = hl; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore();
  ctx.strokeStyle = 'rgba(40,30,80,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
}
