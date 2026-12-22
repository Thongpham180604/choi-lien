// Hạ Cánh Mặt Trăng – điều khiển tàu đổ bộ đáp nhẹ nhàng xuống bãi đáp. Tiết kiệm nhiên liệu, coi chừng gió và địa hình hiểm trở.
import { arcade, Hub, T, text, panel, clamp } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let W = 360, H = 600;
function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function level(n, k = 1) {
  const r = rng(n * 977 + 13); for (let k = 0; k < 6; k++) r(); const pts = [], seg = 18, padW = Math.max(k > 1.5 ? 30 : 36, (80 - n * 4) / Math.sqrt(k)), padAt = 2 + Math.floor(r() * (seg - 5));
  let y = 470 + r() * 60;
  for (let i = 0; i <= seg; i++) { const x = (i / seg) * W; if (i === padAt + 1) { pts.push([pts[pts.length - 1][0] + padW, pts[pts.length - 1][1]]); continue; } if (i !== padAt) y = clamp(y + (r() - 0.5) * (70 + n * 10), 300, 560); pts.push([x, y * H / 600]); }
  const pad = { x1: pts[padAt][0], x2: pts[padAt][0] + padW, y: pts[padAt][1] };
  let mx = -1; const mono = pts.filter((p) => (p[0] > mx + 0.1 ? ((mx = p[0]), true) : false)); // bỏ mọi điểm lọt vào giữa bãi đáp (trước đây có thể tạo gai đá ngay trên bãi)
  return { pts: mono, pad, grav: (32 + n * 3) * (0.8 + 0.2 * k), wind: n >= (k > 1.2 ? 2 : k < 1 ? 5 : 3) ? (r() - 0.5) * (6 + n * 2) * Math.sqrt(k) : 0, fuel: Math.max(60, 120 - n * 5) / Math.sqrt(k), gust: k > 1.2 };
}
function groundY(lv, x) { const p = lv.pts; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const a = p[i - 1], b = p[i], t = (x - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * t; } return p[p.length - 1][1]; }
// Bầu trời vẽ sẵn một lần (độ phân giải ×2): chuyển màu đêm, tinh vân, sao, hành tinh xanh
let SKY = null;
function relay() { SKY = null; } // [w20] sân co giãn: vẽ lại bầu trời theo cỡ mới
function sky() {
  if (SKY) return SKY; const S = 2, c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const x = c.getContext('2d'); x.scale(S, S);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b0820'); g.addColorStop(0.6, '#1d1640'); g.addColorStop(1, '#2c2156'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (const [cx, cy, r, col] of [[80, 160, 140, 'rgba(123,104,200,.16)'], [300, 260, 120, 'rgba(232,83,111,.10)'], [200, 60, 100, 'rgba(90,216,208,.08)']]) { const n = x.createRadialGradient(cx, cy, 0, cx, cy, r); n.addColorStop(0, col); n.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = n; x.fillRect(0, 0, W, H); }
  let sd = 3; const rr = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 130; i++) { x.globalAlpha = 0.3 + rr() * 0.7; x.fillStyle = '#fff'; x.beginPath(); x.arc(rr() * W, rr() * 440, rr() * 1.1 + 0.2, 0, 7); x.fill(); } x.globalAlpha = 1;
  const px = 292, py = 122, pr = 24, pg = x.createRadialGradient(px - 8, py - 8, 2, px, py, pr); pg.addColorStop(0, '#9fd8ff'); pg.addColorStop(0.6, '#4a8fe0'); pg.addColorStop(1, '#1d3c78'); x.fillStyle = pg; x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill();
  x.save(); x.beginPath(); x.arc(px, py, pr, 0, 7); x.clip(); x.fillStyle = 'rgba(80,190,120,.75)'; x.beginPath(); x.ellipse(px - 6, py - 4, 9, 6, 0.5, 0, 7); x.ellipse(px + 10, py + 8, 7, 4, -0.3, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.ellipse(px + 2, py - 14, 12, 2.5, 0.1, 0, 7); x.fill(); x.restore();
  const at = x.createRadialGradient(px, py, pr, px, py, pr + 8); at.addColorStop(0, 'rgba(140,200,255,.35)'); at.addColorStop(1, 'rgba(140,200,255,0)'); x.fillStyle = at; x.beginPath(); x.arc(px, py, pr + 8, 0, 7); x.fill();
  return (SKY = c);
}
function spawn(g) { g.lv = level(g.n, g.k); g.s = { x: 60 + (g.n % 3) * 100, y: 104, vx: 20 * (g.n % 2 ? -1 : 1), vy: 0, a: 0, fuel: g.lv.fuel * (g.fuelK || 1), thrust: false }; g.res = null; g.resT = 0; g.lowW = 0; }
arcade({
  modes: DIFF, defMode: 'default',
  W, H, fluid: { minH: 460, maxW: 900, maxH: 800 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  perks: [['fuel', '⛽', 'Bình lớn', 'Big tank', '+10% nhiên liệu', '+10% fuel', 4, 50], ['life', '🚀', 'Tàu dự phòng', 'Spare lander', '+1 tàu đổ bộ', '+1 lander', 2, 120], ['gear', '🦿', 'Chân đế êm', 'Soft legs', 'Chịu va chạm mạnh hơn 10%', 'Tolerates 10% harder landings', 3, 70]],
  coins: (score) => score / 40,
  sub: () => T('Giữ để đẩy, kéo ngang để nghiêng · ↑ đẩy, ← → nghiêng', 'Hold to thrust, drag sideways to tilt · ↑ thrust, ← → tilt'),
  init(mode, api) { const g = { k: DK[mode] || 1, dk: mode, fuelK: 1 + api.perk('fuel') * 0.1, gearK: 1 + api.perk('gear') * 0.1, n: 1, lives: 3 + api.perk('life') + (mode === 'easy' ? 2 : mode === 'expert' ? -1 : 0), score: 0, touch: null, landed: 0 }; spawn(g); return g; },
  update(dt, g, api) {
    if (g.res) { g.resT -= dt; if (g.resT <= 0) { if (g.res === 'ok') { g.n++; spawn(g); } else if (g.lives <= 0) api.end(g.score, { title: T('Hết tàu đổ bộ', 'Out of landers'), lines: [T('Đáp thành công ', 'Landings: ') + g.landed] }); else spawn(g); } return; }
    const s = g.s, k = api.held, lv = g.lv;
    if (k.has('ArrowLeft') || k.has('KeyA')) s.a -= 2.4 * dt; if (k.has('ArrowRight') || k.has('KeyD')) s.a += 2.4 * dt;
    if (g.touch) s.a += (clamp(g.touch.dx / 70, -1, 1) * 1.45 - s.a) * Math.min(1, dt * 8);
    s.a = clamp(s.a, -1.6, 1.6);
    s.thrust = s.fuel > 0 && (k.has('ArrowUp') || k.has('KeyW') || k.has('Space') || !!g.touch);
    if (s.thrust) { s.vx += Math.sin(s.a) * 90 * dt; s.vy -= Math.cos(s.a) * 90 * dt; s.fuel = Math.max(0, s.fuel - 12 * dt); g.snd = (g.snd || 0) - dt; if (g.snd <= 0) { g.snd = 0.09; Hub.sound.tone(70 + Math.random() * 30, 0.08, 'sawtooth', 0.025); } if (s.fuel < lv.fuel * 0.2 && !g.lowW) { g.lowW = 1; Hub.toast(T('Sắp hết nhiên liệu!', 'Low fuel!')); Hub.sound.play('error'); } if (Math.random() < 0.6) api.P.burst(s.x - Math.sin(s.a) * 16, s.y + Math.cos(s.a) * 16, Math.random() < 0.5 ? '#f29c3c' : '#f2c14e', 1, 60, 0); }
    s.vy += lv.grav * dt; s.vx += lv.wind * (lv.gust ? 1 + 0.8 * Math.sin(api.t * 1.3) : 1) * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.x < 0) s.x += W; if (s.x > W) s.x -= W;
    if (s.y < -200) s.vy = Math.max(s.vy, 0);
    const foot = s.y + 14, gy = Math.min(groundY(lv, s.x - 10), groundY(lv, s.x + 10), groundY(lv, s.x));
    if (foot >= gy) {
      const onPad = s.x - 10 >= lv.pad.x1 - 2 && s.x + 10 <= lv.pad.x2 + 2, tol = (g.gearK || 1) / Math.sqrt(g.k || 1), soft = Math.abs(s.vy) < 42 * tol && Math.abs(s.vx) < 26 * tol && Math.abs(s.a) < 0.22 * (g.gearK || 1);
      if (onPad && soft) { s.y = lv.pad.y - 14; const pts = 100 + Math.round(s.fuel * 3) + (Math.abs(s.vy) < 15 ? 100 : 0); g.score += Math.round(pts * (1 + Math.floor(g.n / 4)) * (g.k || 1)); g.landed++; g.res = 'ok'; g.resT = 1.8; Hub.sound.play('win'); api.P.text(s.x, s.y - 40, '+' + pts, '#3fb47a'); if (Math.abs(s.vy) < 15) Hub.unlock('feather'); if (g.n >= 5) Hub.unlock('l5'); if (g.n >= 10) Hub.unlock('l10'); }
      else { g.lives--; g.res = 'crash'; g.resT = 1.8; api.P.burst(s.x, s.y, '#f29c3c', 40, 220, 300); api.shake(10); Hub.vibrate(100); Hub.sound.play('lose'); g.why = !onPad ? T('Trượt bãi đáp', 'Missed the pad') : Math.abs(s.a) >= 0.22 ? T('Nghiêng quá', 'Too tilted') : T('Rơi quá nhanh', 'Too fast'); }
    }
  },
  down(x, y, g) { g.touch = { x0: x, dx: 0 }; },
  move(x, y, d, g) { if (d && g.touch) g.touch.dx = x - g.touch.x0; },
  up(x, y, g) { g.touch = null; },
  draw(ctx, g, api) {
    ctx.drawImage(sky(), 0, 0, W, H);
    for (let i = 0; i < 14; i++) { const tw = 0.4 + 0.6 * Math.abs(Math.sin(api.t * (1 + i % 3) + i)); ctx.globalAlpha = tw; ctx.fillStyle = '#fff'; const x = (i * 131 + 40) % W, y = (i * 67 + 20) % 380; ctx.fillRect(x - 0.5, y - 2, 1, 4); ctx.fillRect(x - 2, y - 0.5, 4, 1); } ctx.globalAlpha = 1;
    const lv = g.lv;
    // địa hình: lớp đá có chuyển màu, viền sáng trên đỉnh, hố thiên thạch
    if (g.tLv !== lv || g.tH !== H) { g.tH = H; g.tLv = lv; const tg = ctx.createLinearGradient(0, H * 0.5, 0, H); tg.addColorStop(0, '#6d6496'); tg.addColorStop(1, '#2f2950'); g.tFill = tg; }
    ctx.fillStyle = g.tFill; ctx.beginPath(); ctx.moveTo(0, H); for (const p of lv.pts) ctx.lineTo(p[0], p[1]); ctx.lineTo(W, H); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(20,14,40,.35)'; for (let i = 0; i < 9; i++) { const cx = (i * 97 + lv.pad.x1) % W, cy = groundY(lv, cx) + 30 + (i * 37) % 80; ctx.beginPath(); ctx.ellipse(cx, cy, 10 + (i % 3) * 6, 4 + (i % 2) * 2, 0, 0, 7); ctx.fill(); } ctx.restore();
    ctx.strokeStyle = '#b3a9d6'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); lv.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.stroke();
    // bãi đáp: đèn chạy + cột sáng dẫn đường
    const pw = lv.pad.x2 - lv.pad.x1, bg = ctx.createLinearGradient(0, lv.pad.y - 90, 0, lv.pad.y); bg.addColorStop(0, 'rgba(90,216,208,0)'); bg.addColorStop(1, 'rgba(90,216,208,' + (0.18 + 0.08 * Math.sin(api.t * 3)) + ')'); ctx.fillStyle = bg; ctx.fillRect(lv.pad.x1, lv.pad.y - 90, pw, 90);
    ctx.fillStyle = '#3c3560'; ctx.fillRect(lv.pad.x1 - 2, lv.pad.y - 1, pw + 4, 8); ctx.fillStyle = '#5ad8d0'; ctx.fillRect(lv.pad.x1, lv.pad.y - 3, pw, 4);
    for (let k = 0; k < 5; k++) { const on = Math.floor(api.t * 6) % 5 === k; ctx.fillStyle = on ? '#fff6c8' : 'rgba(242,193,78,.5)'; ctx.beginPath(); ctx.arc(lv.pad.x1 + 4 + k * (pw - 8) / 4, lv.pad.y + 3, on ? 2.4 : 1.6, 0, 7); ctx.fill(); }
    const bl = Math.sin(api.t * 6) > 0; ctx.fillStyle = '#8d84aa'; ctx.fillRect(lv.pad.x1, lv.pad.y - 14, 2, 11); ctx.fillRect(lv.pad.x2 - 2, lv.pad.y - 14, 2, 11); ctx.fillStyle = bl ? '#e8536f' : '#5a2a3a'; ctx.beginPath(); ctx.arc(lv.pad.x1 + 1, lv.pad.y - 15, 2.5, 0, 7); ctx.arc(lv.pad.x2 - 1, lv.pad.y - 15, 2.5, 0, 7); ctx.fill();
    const s = g.s;
    if (!(g.res === 'crash')) {
      // bóng tàu in trên mặt đất khi lại gần
      const gy0 = groundY(lv, s.x), dist = gy0 - s.y; if (dist < 160) { ctx.fillStyle = 'rgba(0,0,0,' + (0.35 * (1 - dist / 160)).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(s.x, gy0 + 1, 16 * (1 - dist / 320), 3, 0, 0, 7); ctx.fill(); }
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
      if (s.thrust) { const fl = 18 + Math.random() * 12, fg = ctx.createLinearGradient(0, 11, 0, 11 + fl); fg.addColorStop(0, '#fff6c8'); fg.addColorStop(0.35, '#f2c14e'); fg.addColorStop(1, 'rgba(242,108,60,0)'); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-6, 11); ctx.quadraticCurveTo(0, 11 + fl * 1.2, 6, 11); ctx.fill(); ctx.fillStyle = 'rgba(255,200,120,.18)'; ctx.beginPath(); ctx.arc(0, 16, 14, 0, 7); ctx.fill(); }
      ctx.strokeStyle = '#d9d2ee'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-14, 14); ctx.moveTo(8, 5); ctx.lineTo(14, 14); ctx.moveTo(-17, 14); ctx.lineTo(-11, 14); ctx.moveTo(11, 14); ctx.lineTo(17, 14); ctx.stroke();
      ctx.fillStyle = '#6b6290'; ctx.beginPath(); ctx.moveTo(-5, 8); ctx.lineTo(5, 8); ctx.lineTo(7, 13); ctx.lineTo(-7, 13); ctx.fill();
      const bdy = ctx.createLinearGradient(-12, 0, 12, 0); bdy.addColorStop(0, '#c99a2e'); bdy.addColorStop(0.5, '#f5d77a'); bdy.addColorStop(1, '#b8861e'); ctx.fillStyle = bdy; ctx.beginPath(); ctx.roundRect(-12, -2, 24, 11, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(120,80,10,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(-4, 9); ctx.moveTo(4, -2); ctx.lineTo(4, 9); ctx.stroke();
      const cab = ctx.createRadialGradient(-3, -9, 1, 0, -6, 10); cab.addColorStop(0, '#f1eefb'); cab.addColorStop(1, '#9d90cf'); ctx.fillStyle = cab; ctx.beginPath(); ctx.arc(0, -6, 9.5, 0, 7); ctx.fill();
      const gl = ctx.createLinearGradient(0, -12, 0, -2); gl.addColorStop(0, '#8ff0e8'); gl.addColorStop(1, '#2a8f9a'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, -7, 4.8, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(-1.6, -8.6, 1.5, 0, 7); ctx.fill();
      ctx.fillStyle = s.thrust || Math.sin(api.t * 8) > 0 ? '#e8536f' : '#6b2a3a'; ctx.beginPath(); ctx.arc(0, -16, 1.6, 0, 7); ctx.fill(); ctx.strokeStyle = '#d9d2ee'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(0, -12); ctx.stroke();
      ctx.restore();
      if (s.thrust && dist < 70 && Math.random() < 0.5) api.P.burst(s.x + (Math.random() - 0.5) * 20, gy0 - 2, '#9d90c0', 1, 70, -20);
    }
    if (s.y < 0 && g.res !== 'crash') { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(s.x, 84); ctx.lineTo(s.x - 9, 100); ctx.lineTo(s.x + 9, 100); ctx.fill(); text(ctx, Math.round(-s.y) + ' m', s.x, 116, 11, '#f2c14e', 'center', 800); }
    // bảng đồng hồ
    panel(ctx, 10, 10, 160, 66, 12, 'rgba(255,255,255,.1)');
    const vOk = Math.abs(s.vy) < 42, hOk = Math.abs(s.vx) < 26, aOk = Math.abs(s.a) < 0.22;
    text(ctx, T('Rơi ', 'Fall ') + Math.round(s.vy), 20, 30, 12, vOk ? '#9ed8a8' : '#f6a6c5', 'left', 800); text(ctx, T('Trôi ', 'Drift ') + Math.round(s.vx), 92, 30, 12, hOk ? '#9ed8a8' : '#f6a6c5', 'left', 800);
    text(ctx, T('Nghiêng ', 'Tilt ') + Math.round(s.a * 57) + '°', 20, 48, 12, aOk ? '#9ed8a8' : '#f6a6c5', 'left', 800); if (lv.wind) text(ctx, T('Gió ', 'Wind ') + (lv.wind > 0 ? '→' : '←') + Math.abs(lv.wind).toFixed(0), 92, 48, 12, '#c9b8ff', 'left', 800);
    panel(ctx, 20, 58, 140, 8, 4, 'rgba(255,255,255,.15)'); panel(ctx, 20, 58, 140 * s.fuel / lv.fuel, 8, 4, s.fuel < lv.fuel * 0.25 ? '#e8536f' : '#f2c14e');
    text(ctx, String(g.score), W - 16, 32, 22, '#fff', 'right', 900); text(ctx, T('Màn ', 'Level ') + g.n + '  ' + '▲'.repeat(Math.max(0, g.lives)), W - 16, 54, 12, '#c9b8ff', 'right', 800);
    if (g.res) text(ctx, g.res === 'ok' ? T('Đáp an toàn!', 'Safe landing!') : g.why, W / 2, 200, 26, g.res === 'ok' ? '#9ed8a8' : '#f6a6c5', 'center', 900);
  }
});
