// Bi Lắc – bàn bắn bi với hai cần gạt. Giữ bi trên bàn, đập nấm nảy, thắp sáng các làn để nhân điểm. 3 viên bi mỗi ván.
import { arcade, Hub, T, text, panel, rand, clamp } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
const W = 360, H = 600, BR = 9, GRAV = 620, LANE_X = 336;
// tường: các đoạn thẳng [x1,y1,x2,y2]
const WALLS = [[18, 600, 18, 150], [18, 150, 60, 80], [60, 80, 140, 44], [140, 44, 240, 44], [240, 44, 320, 78], [320, 78, 352, 140], [352, 140, 352, 600], [320, 600, 320, 170],
  [18, 470, 108, 530], [320, 470, 228, 530], [42, 380, 42, 450], [42, 450, 96, 486], [296, 380, 296, 450], [296, 450, 242, 486]];
const SLING = [[60, 400, 92, 462, 1], [278, 400, 246, 462, -1]]; // cạnh nảy mạnh
const BUMP = [[124, 170, 22], [214, 170, 22], [169, 238, 22]];
const LANES = [100, 169, 238];
const FL = [{ x: 108, y: 530, len: 54, side: 1, a: 0.5, rest: 0.5, up: -0.45, w: 0 }, { x: 228, y: 530, len: 54, side: -1, a: 0.5, rest: 0.5, up: -0.45, w: 0 }];
function seg(b, x1, y1, x2, y2, bounce, vx0 = 0, vy0 = 0) { const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy, t = clamp(((b.x - x1) * dx + (b.y - y1) * dy) / l2, 0, 1), px = x1 + dx * t, py = y1 + dy * t, ex = b.x - px, ey = b.y - py, d = Math.hypot(ex, ey);
  if (d >= BR || d === 0) return false; const nx = ex / d, ny = ey / d; b.x = px + nx * BR; b.y = py + ny * BR; const rvx = b.vx - vx0, rvy = b.vy - vy0, vn = rvx * nx + rvy * ny; if (vn < 0) { b.vx -= (1 + bounce) * vn * nx; b.vy -= (1 + bounce) * vn * ny; } return true; }
// nhiệm vụ: hoàn thành để nhận thưởng lớn; mỗi 2 nhiệm vụ thêm 1 viên bi
const MIS = [['bump', 12, 'Đập nấm 12 lần', 'Hit bumpers 12 times'], ['lane', 3, 'Thắp 3 đèn làn', 'Light 3 lane lights'], ['sling', 6, 'Nảy cạnh hồng 6 lần', 'Hit the pink kickers 6 times'], ['bump', 25, 'Đập nấm 25 lần', 'Hit bumpers 25 times'], ['lane', 6, 'Thắp 6 đèn làn', 'Light 6 lane lights'], ['score', 30000, 'Ghi 30 000 điểm trong viên này', 'Score 30,000 on this ball'], ['sling', 12, 'Nảy cạnh hồng 12 lần', 'Hit the pink kickers 12 times']];
function newMission(g) { const m = MIS[g.misN % MIS.length], k = 1 + Math.floor(g.misN / MIS.length); g.mis = { id: m[0], need: m[1] * k, have: 0, vi: m[2].replace(String(m[1]), String(m[1] * k)), en: m[3].replace(String(m[1]), String(m[1] * k)), base: g.score }; }
function tickMission(g, id, n, api) { if (!g.mis || g.mis.id !== id) return; g.mis.have = id === 'score' ? g.score - g.mis.base : g.mis.have + n; if (g.mis.have >= g.mis.need) { const prize = 2500 * (1 + g.misN); g.score += prize * g.mult; g.misN++; g.misDone = 2.2; Hub.sound.play('record'); api.P.text(W / 2, 300, T('Nhiệm vụ xong! +', 'Mission complete! +') + prize * g.mult, '#f2c14e'); api.P.burst(W / 2, 300, '#f2c14e', 30, 220, 100); if (g.misN % 2 === 0) { g.balls++; Hub.toast(T('Thêm 1 viên bi!', 'Extra ball!')); } newMission(g); } }
function flipEnd(f) { const a = f.side > 0 ? f.a : Math.PI - f.a; return [f.x + Math.cos(a) * f.len, f.y + Math.sin(a) * f.len]; }
arcade({
  modes: DIFF, defMode: 'default',
  W, H, goal: 1000,
  perks: [['save', '🛟', 'Cứu bi lâu', 'Longer save', '+3 giây cứu bi', '+3 s ball save', 3, 60], ['extra', '⚪', 'Thêm bi', 'Extra ball', '+1 viên bi mỗi ván', '+1 ball per game', 2, 200], ['bump', '🍄', 'Nấm vàng', 'Golden bumpers', 'Nấm nảy +25% điểm', 'Bumpers score +25%', 4, 50]],
  coins: (score) => score / 80,
  sub: () => T('Chạm nửa trái/phải để gạt (hoặc ← → / Z M) · giữ Space hoặc chạm để bắn bi', 'Tap left/right half to flip (or ← → / Z M) · hold Space or tap to launch'),
  init: (mode, api) => ({ k: DK[mode] || 1, dk: mode, gk: Math.pow(DK[mode] || 1, 0.45), saveT: Math.max(0, 6 + api.perk('save') * 3 + (mode === 'easy' ? 6 : mode === 'hard' ? -3 : mode === 'expert' ? -6 : 0)), bumpK: 1 + api.perk('bump') * 0.25, ball: null, balls: 3 + api.perk('extra') + (mode === 'easy' ? 1 : mode === 'expert' ? -1 : 0), score: 0, mult: 1, lanes: [0, 0, 0], plunge: 0, charging: false, touch: [false, false], lit: 0, bumpHit: [0, 0, 0], save: 6, lastBall: 0, misN: 0, mis: null, misDone: 0 }),
  onStart: (g) => newMission(g),
  down(x, y, g) { if (!g.ball) { g.charging = true; return; } /* cần gạt: xử lý đa điểm ở cả màn hình (bên dưới) */ },
  up(x, y, g) { if (g.charging) { launch(g); return; } },
  update(dt, g, api) {
    const h = api.held, L = g.touch[0] || h.has('ArrowLeft') || h.has('KeyZ') || h.has('ShiftLeft') || h.has('KeyA'), R = g.touch[1] || h.has('ArrowRight') || h.has('KeyM') || h.has('ShiftRight') || h.has('KeyL');
    if (!g.ball) { if (h.has('Space') || h.has('ArrowDown')) { g.charging = true; g.kbc = true; } else if (g.kbc) { g.kbc = false; launch(g); } if (g.charging) g.plunge = Math.min(1, g.plunge + dt * 1.2); return; }
    const sub = 6, sdt = dt / sub;
    for (let s = 0; s < sub; s++) {
      FL.forEach((f, i) => { const want = (i ? R : L) ? f.up : f.rest, old = f.a; f.a += clamp(want - f.a, -22 * sdt, 22 * sdt); f.w = (f.a - old) / sdt; if (f.a !== old && want === f.up && Math.abs(f.a - f.up) < 0.01 && !f.snd) { f.snd = true; Hub.sound.tone(160, 0.03, 'square', 0.05); } if (want !== f.up) f.snd = false; });
      const b = g.ball; b.vy += GRAV * (g.gk || 1) * sdt; b.x += b.vx * sdt; b.y += b.vy * sdt;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 1100) { b.vx *= 1100 / sp; b.vy *= 1100 / sp; }
      for (const w of WALLS) seg(b, ...w, 0.45);
      if (b.x > 320 && b.y > 170) { /* làn bắn */ } else seg(b, 320, 170, 320, 600, 0.4);
      for (const [x1, y1, x2, y2] of SLING) if (seg(b, x1, y1, x2, y2, 0.4)) { const nx = (y2 - y1), ny = -(x2 - x1), l = Math.hypot(nx, ny), sgn = Math.sign((b.x - x1) * nx + (b.y - y1) * ny) || 1; b.vx += nx / l * 260 * sgn; b.vy += ny / l * 260 * sgn; add(g, 10, api); tickMission(g, 'sling', 1, api); Hub.sound.tone(500, 0.04, 'square', 0.05); }
      BUMP.forEach(([bx, by, r], i) => { const dx = b.x - bx, dy = b.y - by, d = Math.hypot(dx, dy); if (d < r + BR) { const nx = dx / d, ny = dy / d; b.x = bx + nx * (r + BR); b.y = by + ny * (r + BR); const vn = b.vx * nx + b.vy * ny; b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; b.vx += nx * 320; b.vy += ny * 320; g.bumpHit[i] = 0.15; add(g, Math.round(50 * g.bumpK), api); tickMission(g, 'bump', 1, api); Hub.sound.tone(700 + i * 120, 0.05, 'triangle', 0.08); api.P.burst(bx + nx * r, by + ny * r, '#f2c14e', 4, 90, 0); } });
      for (const f of FL) { const [ex, ey] = flipEnd(f), dx = ex - f.x, dy = ey - f.y, t = clamp(((b.x - f.x) * dx + (b.y - f.y) * dy) / (f.len * f.len), 0, 1), r = t * f.len, vxs = -Math.sin(f.side > 0 ? f.a : Math.PI - f.a) * (f.side > 0 ? f.w : -f.w) * r, vys = Math.cos(f.side > 0 ? f.a : Math.PI - f.a) * (f.side > 0 ? f.w : -f.w) * r; seg(b, f.x, f.y, ex, ey, 0.3, vxs, vys); }
      // làn trên cùng
      if (b.y < 74 && b.vy < 0) LANES.forEach((lx, i) => { if (Math.abs(b.x - lx) < 14 && !g.lanes[i]) { g.lanes[i] = 1; add(g, 100, api); tickMission(g, 'lane', 1, api); Hub.sound.play('bonus'); if (g.lanes.every(Boolean)) { g.lanes = [0, 0, 0]; g.mult = Math.min(5, g.mult + 1); Hub.toast(T('Nhân điểm ×', 'Multiplier ×') + g.mult); Hub.sound.play('record'); if (g.mult >= 3) Hub.unlock('mult3'); } } });
    }
    tickMission(g, 'score', 0, api); g.misDone = Math.max(0, g.misDone - dt); g.bumpHit = g.bumpHit.map((v) => Math.max(0, v - dt)); g.save = Math.max(0, g.save - dt);
    if (g.ball.y > H + 20) { if (g.save > 0) { g.ball = null; g.plunge = 0; Hub.toast(T('Bi được cứu! Bắn lại', 'Ball saved! Launch again')); return; } g.balls--; g.ball = null; g.plunge = 0; if (g.mis && g.mis.id === 'score') g.mis.base = g.score; Hub.sound.play('lose'); api.shake(5); if (g.balls <= 0) { if (g.score >= 10000) Hub.unlock('s10k'); return api.end(g.score, { title: T('Hết bi!', 'No balls left!'), lines: [T('Hệ số cao nhất ×', 'Top multiplier ×') + g.mult] }); } }
  },
  draw(ctx, g, api) {
    const bgc = ctx.createLinearGradient(0, 0, 0, H); bgc.addColorStop(0, '#2b2148'); bgc.addColorStop(1, '#4a3b70'); ctx.fillStyle = bgc; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#3d3060'; ctx.beginPath(); ctx.moveTo(18, 600); ctx.lineTo(18, 150); ctx.lineTo(60, 80); ctx.lineTo(140, 44); ctx.lineTo(240, 44); ctx.lineTo(320, 78); ctx.lineTo(352, 140); ctx.lineTo(352, 600); ctx.fill();
    text(ctx, '×' + g.mult, W / 2 - 4, 330, 40, 'rgba(255,255,255,.12)', 'center', 900);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#a99be0'; ctx.lineWidth = 5; for (const w of WALLS) { ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[2], w[3]); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(320, 170); ctx.lineTo(320, 600); ctx.stroke();
    ctx.strokeStyle = '#f6a6c5'; ctx.lineWidth = 7; for (const s of SLING) { ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); }
    LANES.forEach((x, i) => { ctx.fillStyle = g.lanes[i] ? '#f2c14e' : '#5a4a85'; ctx.beginPath(); ctx.arc(x, 62, 7, 0, 7); ctx.fill(); });
    BUMP.forEach(([x, y, r], i) => { ctx.fillStyle = g.bumpHit[i] ? '#fff' : '#e8536f'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.fillStyle = '#f8c1cc'; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 7); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x, y, r * 0.25, 0, 7); ctx.fill(); });
    for (const f of FL) { const [ex, ey] = flipEnd(f); ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, 7); ctx.fill(); }
    // lò xo
    ctx.fillStyle = '#655e85'; ctx.fillRect(326, 560 + g.plunge * 30, 22, 40); ctx.strokeStyle = '#c9bff0'; ctx.lineWidth = 2; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(326, 566 + g.plunge * 30 + k * 8); ctx.lineTo(348, 570 + g.plunge * 30 + k * 8); ctx.stroke(); }
    const b = g.ball || { x: LANE_X, y: 548 + g.plunge * 30 };
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(b.x + 2, b.y + 3, BR, 0, 7); ctx.fill(); const gr = ctx.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, BR); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#9aa0b5'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.fill();
    panel(ctx, 70, 8, 220, 30, 10, 'rgba(255,255,255,.12)'); text(ctx, String(g.score), W / 2, 30, 18, '#fff', 'center', 900); text(ctx, '●'.repeat(g.balls), 296, 30, 12, '#f2c14e', 'right', 900);
    if (g.mis) { const m = g.mis, pr = Math.min(1, m.have / m.need); panel(ctx, W / 2 - 96, 98, 192, 30, 10, g.misDone > 0 ? 'rgba(242,193,78,.35)' : 'rgba(0,0,0,.28)'); text(ctx, '🎯 ' + T(m.vi, m.en), W / 2 - 2, 112, 10, '#fff', 'center', 800); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(W / 2 - 84, 119, 168, 4); ctx.fillStyle = '#f2c14e'; ctx.fillRect(W / 2 - 84, 119, 168 * pr, 4); }
    if (!g.ball) text(ctx, T('Giữ để nén lò xo, thả để bắn', 'Hold to pull the plunger, release'), W / 2, 420, 13, '#fff', 'center', 800);
    if (g.ball && g.save > 0) text(ctx, T('Cứu bi', 'Ball save'), W / 2, 590, 11, '#5ad8d0', 'center', 800);
  }
});
function add(g, v, api) { g.score += v * g.mult; }
function launch(g) { if (g.ball) return; g.charging = false; const p = Math.max(0.65, g.plunge); g.ball = { x: LANE_X, y: 540, vx: 0, vy: -820 * p - 260 }; g.plunge = 0; g.save = g.saveT; Hub.sound.tone(220, 0.1, 'sawtooth', 0.06); }
// [w27] cần gạt cảm ứng đa điểm trên CẢ màn hình (kể cả hai dải trống hai bên bàn khi điện thoại xoay ngang): nửa trái màn = cần trái, nửa phải = cần phải; hai ngón giữ cả hai cần cùng lúc
const PT = new Map();
function syncT() { const g = window.__t && window.__t.g; if (!g) return; g.touch = [false, false]; for (const v of PT.values()) g.touch[v] = true; }
addEventListener('pointerdown', (e) => { const t = window.__t; if (!t || t.state !== 'run' || Hub.paused || !t.g || !t.g.ball) return; if (e.button > 0 || (e.target.closest && e.target.closest('button, a, input, select, [role=button], .seg'))) return;
  const sd = e.clientX < innerWidth / 2 ? 0 : 1; PT.set(e.pointerId, sd); t.g.tp = sd; syncT(); }, true);
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (PT.delete(e.pointerId)) syncT(); }, true);
addEventListener('blur', () => { PT.clear(); syncT(); });
