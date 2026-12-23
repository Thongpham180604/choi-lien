// Khúc Côn Cầu Đĩa – đẩy đĩa trượt vào khung thành đối thủ. Cảm ứng: kéo gậy ở nửa sân của mình; bàn phím: P1 W A S D, P2 mũi tên.
import { duel, Hub, T } from './duel.js';
const W = 360, H = 600, MR = 24, PR = 15, GOAL = 130, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
// Mặt bàn khúc côn cầu vẽ sẵn (×2): băng trắng xanh, lỗ thổi khí, vạch kẻ, băng viền
let RINK = null;
function rink() {
  if (RINK) return RINK; const S = 2, c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const x = c.getContext('2d'); x.scale(S, S);
  const g = x.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, H * 0.7); g.addColorStop(0, '#f6fbff'); g.addColorStop(1, '#d9ecfb'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(120,160,200,.22)'; for (let yy = 14; yy < H; yy += 20) for (let xx = 14 + ((yy / 20) % 2) * 10; xx < W; xx += 20) { x.beginPath(); x.arc(xx, yy, 1.1, 0, 7); x.fill(); }
  x.strokeStyle = '#e8536f'; x.globalAlpha = 0.55; x.lineWidth = 4; x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke(); x.globalAlpha = 1;
  x.strokeStyle = '#9cc4e6'; x.lineWidth = 3; x.beginPath(); x.arc(W / 2, H / 2, 50, 0, 7); x.stroke(); x.fillStyle = '#9cc4e6'; x.beginPath(); x.arc(W / 2, H / 2, 6, 0, 7); x.fill();
  x.strokeStyle = 'rgba(232,83,111,.5)'; x.beginPath(); x.arc(W / 2, 0, 80, 0, Math.PI); x.stroke(); x.strokeStyle = 'rgba(123,104,200,.5)'; x.beginPath(); x.arc(W / 2, H, 80, Math.PI, 7); x.stroke();
  x.strokeStyle = 'rgba(120,160,200,.35)'; x.lineWidth = 2; for (const yy of [H * 0.25, H * 0.75]) { x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }
  x.strokeStyle = '#bcd6ee'; x.lineWidth = 6; x.strokeRect(3, 3, W - 6, H - 6); x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 1.5; x.strokeRect(7, 7, W - 14, H - 14);
  return (RINK = c);
}
duel({ stickUI: false, // [w27] điều khiển bằng chạm/vị trí ngón – không vẽ cần ảo
  W, H, split: 'tb', rounds: 5,
  init: () => ({ m: [{ x: W / 2, y: H - 80, vx: 0, vy: 0 }, { x: W / 2, y: 80, vx: 0, vy: 0 }], pk: { x: W / 2, y: H / 2, vx: 0, vy: 0 }, serve: 0, hits: 0 }),
  round(g) { g.trail = []; g.m[0].x = g.m[1].x = W / 2; g.m[0].y = H - 80; g.m[1].y = 80; g.pk = { x: W / 2, y: g.serve ? H / 2 - 70 : H / 2 + 70, vx: 0, vy: 0 }; g.hits = 0; },
  update(dt, g, ctl, api) {
    g.m.forEach((m, i) => { const c = ctl[i], ox = m.x, oy = m.y, y0 = i ? MR : H / 2 + MR, y1 = i ? H / 2 - MR : H - MR;
      if (c.pos) { const tx = c.pos.x, ty = c.pos.y, d = Math.hypot(tx - m.x, ty - m.y), sp = Math.min(d, 1100 * dt); if (d > 0.5) { m.x += (tx - m.x) / d * sp; m.y += (ty - m.y) / d * sp; } }
      else { m.x += c.x * 430 * dt; m.y += c.y * 430 * dt; }
      m.x = cl(m.x, MR, W - MR); m.y = cl(m.y, y0, y1); m.vx = (m.x - ox) / dt; m.vy = (m.y - oy) / dt; });
    const p = g.pk, steps = 4;
    for (let k = 0; k < steps; k++) {
      const h = dt / steps; p.x += p.vx * h; p.y += p.vy * h;
      if (p.x < PR) { p.x = PR; p.vx = Math.abs(p.vx) * 0.9; api.sound.tone(300, 0.03, 'square', 0.05); } if (p.x > W - PR) { p.x = W - PR; p.vx = -Math.abs(p.vx) * 0.9; api.sound.tone(300, 0.03, 'square', 0.05); }
      const inGoal = Math.abs(p.x - W / 2) < GOAL / 2;
      if (p.y < PR && !inGoal) { p.y = PR; p.vy = Math.abs(p.vy) * 0.9; } if (p.y > H - PR && !inGoal) { p.y = H - PR; p.vy = -Math.abs(p.vy) * 0.9; }
      if (p.y < -PR) { g.serve = 1; api.P.burst(p.x, 10, '#7b68c8', 20, 160, 0); if (g.hits >= 1 && api.cpu()) Hub.unlock('goal'); return api.point(0, T('Vào!', 'Goal!')); }
      if (p.y > H + PR) { g.serve = 0; api.P.burst(p.x, H - 10, '#e8536f', 20, 160, 0); return api.point(1, T('Vào!', 'Goal!')); }
      for (const m of g.m) { const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy); if (d < MR + PR && d > 0) { const nx = dx / d, ny = dy / d; p.x = m.x + nx * (MR + PR); p.y = m.y + ny * (MR + PR); const rv = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny; if (rv < 0) { p.vx -= 1.9 * rv * nx; p.vy -= 1.9 * rv * ny; } g.hits++; api.sound.tone(520, 0.03, 'triangle', 0.08); } }
    }
    const sp = Math.hypot(p.vx, p.vy);
    // đĩa nằm yên quá lâu thì tự trôi nhẹ sang phía bên kia (tránh ván bị treo)
    g.idle = sp < 25 ? (g.idle || 0) + dt : 0; if (g.idle > 3.5) { g.idle = 0; p.vy = p.y > H / 2 ? -160 : 160; p.vx = (Math.random() - 0.5) * 80; api.sound.tone(700, 0.06, 'sine', 0.06); }
    if (sp > 1300) { p.vx *= 1300 / sp; p.vy *= 1300 / sp; } p.vx *= Math.exp(-0.25 * dt); p.vy *= Math.exp(-0.25 * dt);
    if (sp > 1100 && api.cpu()) Hub.unlock('smash');
  },
  ai(g, dt, L = 5) { // [w21] bậc cao: máy nhanh hơn và đánh xiên vào góc khung thành
    const m = g.m[1], p = g.pk, lv = 0.55 + 0.042 * L; let tx, ty;
    if (p.y < H / 2 + 20 && (p.vy < 120 || p.y < m.y)) { tx = p.x + (p.x - W / 2) * (L >= 6 ? 0.35 : 0.1); ty = p.y - 26; if (p.y < m.y + 6) { tx = p.x + (p.x < W / 2 ? 30 : -30); ty = p.y - 40; } }
    else { tx = W / 2 + (p.x - W / 2) * 0.55; ty = 70; }
    const d = Math.hypot(tx - m.x, ty - m.y), s = Math.min(1, d / 30) * lv; return { x: d ? (tx - m.x) / d * s * 1.6 : 0, y: d ? (ty - m.y) / d * s * 1.6 : 0, a: false };
  },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.drawImage(rink(), 0, 0, W, H);
    // khe gió lấp lánh nhẹ + khung thành phát sáng
    const gl = 0.5 + 0.5 * Math.sin(t * 4); ctx.fillStyle = 'rgba(232,83,111,' + (0.25 + gl * 0.25) + ')'; ctx.beginPath(); ctx.ellipse(W / 2, 0, GOAL / 2 + 6, 16, 0, 0, Math.PI); ctx.fill(); ctx.fillStyle = 'rgba(123,104,200,' + (0.25 + gl * 0.25) + ')'; ctx.beginPath(); ctx.ellipse(W / 2, H, GOAL / 2 + 6, 16, 0, Math.PI, 7); ctx.fill();
    ctx.fillStyle = '#e8536f'; ctx.fillRect(W / 2 - GOAL / 2, 0, GOAL, 6); ctx.fillStyle = '#7b68c8'; ctx.fillRect(W / 2 - GOAL / 2, H - 6, GOAL, 6);
    const p = g.pk;
    // vệt đuôi của đĩa theo tốc độ
    const tr = g.trail || (g.trail = []); tr.push(p.x, p.y); if (tr.length > 16) tr.splice(0, 2); const spd = Math.hypot(p.vx || 0, p.vy || 0);
    if (spd > 260) for (let k = 0; k < tr.length; k += 2) { const a2 = k / tr.length; ctx.fillStyle = 'rgba(90,216,208,' + (a2 * 0.35 * Math.min(1, spd / 900)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(tr[k], tr[k + 1], PR * (0.4 + a2 * 0.6), 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(20,40,70,.2)'; ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 4, PR, PR * 0.9, 0, 0, 7); ctx.fill();
    const pg = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, PR); pg.addColorStop(0, '#5d5390'); pg.addColorStop(1, '#231d3e'); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(p.x, p.y, PR, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5ad8d0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, PR - 5, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(p.x - 5, p.y - 6, 5, 2.5, -0.6, 0, 7); ctx.fill();
    g.m.forEach((m, i) => { const c = i ? '#e8536f' : '#7b68c8', dk = i ? '#a8314c' : '#4f3d9e'; ctx.fillStyle = 'rgba(20,40,70,.22)'; ctx.beginPath(); ctx.ellipse(m.x + 3, m.y + 6, MR, MR * 0.9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(m.x, m.y + 3, MR, 0, 7); ctx.fill();
      const mg = ctx.createRadialGradient(m.x - 8, m.y - 9, 2, m.x, m.y, MR); mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.25, c); mg.addColorStop(1, dk); ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(m.x, m.y, MR, 0, 7); ctx.fill();
      ctx.fillStyle = dk; ctx.beginPath(); ctx.arc(m.x, m.y + 2, MR * 0.5, 0, 7); ctx.fill(); const kg = ctx.createRadialGradient(m.x - 3, m.y - 4, 1, m.x, m.y, MR * 0.48); kg.addColorStop(0, '#fff'); kg.addColorStop(0.4, c); kg.addColorStop(1, dk); ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(m.x, m.y - 1, MR * 0.46, 0, 7); ctx.fill(); });
  }
});
