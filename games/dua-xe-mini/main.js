// Đua Xe Mini – hai xe đồ chơi đua 3 vòng trên đường đua nhìn từ trên xuống. Kéo theo hướng muốn chạy (kéo xa = ga mạnh). Ra khỏi đường thì xe chậm hẳn. Mỗi chặng một đường đua mới.
import { duel, Hub, T } from './duel.js';
let W = 360; const H = 600, HW = 30, LAPS = 3, CR = 10;
const TRACKS = [
  [[180, 540], [300, 520], [320, 420], [260, 330], [310, 230], [300, 100], [180, 70], [60, 100], [50, 220], [110, 300], [50, 400], [70, 520]],
  [[180, 545], [320, 500], [310, 380], [200, 350], [300, 250], [320, 120], [220, 70], [140, 160], [60, 80], [40, 250], [150, 300], [50, 420], [60, 530]],
  [[180, 550], [310, 540], [320, 440], [210, 420], [210, 320], [320, 280], [310, 80], [180, 60], [180, 190], [60, 200], [40, 340], [140, 370], [130, 470], [50, 500]],
];
TRACKS.push(...TRACKS.map((tr) => tr.map(([x, y]) => [W - x, y]))); // bản soi gương: chạy chiều ngược lại – gấp đôi số đường đua
function segDist(px, py, a, b) { const vx = b[0] - a[0], vy = b[1] - a[1], l = vx * vx + vy * vy, t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / l)); return Math.hypot(px - a[0] - vx * t, py - a[1] - vy * t); }
const onTrack = (tr, x, y) => tr.some((a, k) => segDist(x, y, a, tr[(k + 1) % tr.length]) < HW);
const GB = {}; // gradient thân xe theo màu, tạo một lần
function car(ctx, c, col) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.roundRect(-11, -5, 25, 15, 5); ctx.fill();
  ctx.fillStyle = '#2a2240'; for (const [x, y] of [[-9, -9.5], [4, -9.5], [-9, 6.5], [4, 6.5]]) { ctx.beginPath(); ctx.roundRect(x, y, 7, 3.5, 1.5); ctx.fill(); }
  const gb = GB[col] || (GB[col] = (() => { const q = ctx.createLinearGradient(0, -7, 0, 7); q.addColorStop(0, '#fff'); q.addColorStop(0.25, col); q.addColorStop(1, col); return q; })()); ctx.fillStyle = gb; ctx.beginPath(); ctx.moveTo(-12, -6); ctx.lineTo(8, -7); ctx.quadraticCurveTo(14, -6, 14, 0); ctx.quadraticCurveTo(14, 6, 8, 7); ctx.lineTo(-12, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(-10, -1.5, 22, 3); // sọc đua
  ctx.fillStyle = '#2a2240'; ctx.beginPath(); ctx.roundRect(-14, -7, 3, 14, 1); ctx.fill(); // cánh gió
  ctx.fillStyle = 'rgba(180,220,255,.9)'; ctx.beginPath(); ctx.roundRect(1, -4.5, 5, 9, 2); ctx.fill(); ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(13, -4, 1.6, 0, 7); ctx.arc(13, 4, 1.6, 0, 7); ctx.fill(); ctx.restore(); }
duel({
  wide: 900, resize(w) { W = w; }, /* [w20] sân rộng theo màn hình */
  W, H, split: 'tb', rounds: 2,
  hint: (m) => (m === 'duo' ? T('Kéo theo hướng muốn chạy · ' + LAPS + ' vòng · P1 W A S D · P2 mũi tên', 'Drag the way you want to drive · ' + LAPS + ' laps · P1 WASD · P2 arrows') : T('Kéo theo hướng muốn chạy, kéo xa để ga mạnh · ' + LAPS + ' vòng', 'Drag the way you want to drive, further = faster · ' + LAPS + ' laps')),
  init: () => ({ n: 0, c: [], tr: TRACKS[0] }),
  round(g) { g.tr = TRACKS[g.n++ % TRACKS.length].map(([x, y]) => [W / 2 + (x - 180) * Math.min(W / 360, 1.9), y]); /* [w20] sân rộng: kéo giãn đường đua theo chiều ngang */ const [a, b] = g.tr, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang);
    g.c = [0, 1].map((i) => ({ x: a[0] + nx * (i ? -12 : 12) - Math.cos(ang) * 10, y: a[1] + ny * (i ? -12 : 12) - Math.sin(ang) * 10, a: ang, v: 0, next: 1, lap: 0, off: 0 })); g.time = 0; },
  update(dt, g, ctl, api) { g.lv = api.lv; g.time += dt; const tr = g.tr;
    g.c.forEach((c, i) => { const k = ctl[i], m = Math.min(1, Math.hypot(k.x, k.y)); if (m > 0.15) { const ta = Math.atan2(k.y, k.x); let d = ta - c.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; c.a += Math.max(-4.2 * dt, Math.min(4.2 * dt, d)) * Math.min(1, 0.4 + c.v / 150); }
      const on = onTrack(tr, c.x, c.y), top = on ? 230 : 85; c.off = on ? 0 : c.off + dt; c.v += (m * top - c.v) * (m > 0.15 ? 1.6 : 2.4) * dt; if (!on && c.v > top) c.v -= 300 * dt;
      c.x = Math.max(8, Math.min(W - 8, c.x + Math.cos(c.a) * c.v * dt)); c.y = Math.max(8, Math.min(H - 8, c.y + Math.sin(c.a) * c.v * dt));
      const w = tr[c.next % tr.length]; if (Math.hypot(c.x - w[0], c.y - w[1]) < HW + 14) { if (c.next % tr.length === 0) { c.lap++; api.sound.tone(i ? 700 : 820, 0.1, 'triangle', 0.08); if (c.lap >= LAPS) { if (api.cpu() && i === 0 && g.time < 40) Hub.unlock('speed'); return api.point(i, T('Về đích!', 'Finish!')); } } c.next++; }
      if (!on && Math.random() < 0.3) api.P.burst(c.x, c.y, '#c9a57a', 1, 40, 0); });
    if (g.c.length < 2) return; const [a, b] = g.c, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < 2 * CR && d > 0) { const o = (2 * CR - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; b.x += dx / d * o; b.y += dy / d * o; a.v *= 0.97; b.v *= 0.97; } },
  ai(g) { const me = g.c[1]; if (!me) return null; const lv = g.lv || 1, tr = g.tr, w = tr[me.next % tr.length], w2 = tr[(me.next + 1) % tr.length], d = Math.hypot(w[0] - me.x, w[1] - me.y), bl = Math.max(0, Math.min(0.6, 1 - d / 90));
    const tx = w[0] * (1 - bl) + w2[0] * bl, ty = w[1] * (1 - bl) + w2[1] * bl, dx = tx - me.x, dy = ty - me.y, dd = Math.hypot(dx, dy) || 1, thr = 0.62 + lv * 0.035; return { x: dx / dd * thr, y: dy / dd * thr, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) { const tr = g.tr;
    for (let y = 0, k = 0; y < H; y += 40, k++) { ctx.fillStyle = k % 2 ? '#b4dea8' : '#a9d79c'; ctx.fillRect(0, y, W, 40); }
    const path = () => { ctx.beginPath(); tr.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    path(); ctx.strokeStyle = 'rgba(40,60,30,.25)'; ctx.lineWidth = HW * 2 + 22; ctx.stroke(); // bóng mép đường
    path(); ctx.strokeStyle = '#e8536f'; ctx.lineWidth = HW * 2 + 10; ctx.stroke(); ctx.setLineDash([10, 10]); ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]); // vỉa đỏ trắng
    path(); ctx.strokeStyle = '#6f6c84'; ctx.lineWidth = HW * 2; ctx.stroke(); path(); ctx.strokeStyle = '#7d7a93'; ctx.lineWidth = HW * 1.3; ctx.stroke();
    ctx.setLineDash([14, 12]); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; path(); ctx.stroke(); ctx.setLineDash([]);
    // cây bụi rải ngoài đường (cố định theo đường đua)
    for (let k = 0; k < 26; k++) { const x = (k * 131 + tr.length * 17) % W, y = (k * 211 + 30) % H; let near = false; for (let j = 0; j < tr.length && !near; j++) { const p = tr[j], q = tr[(j + 1) % tr.length], dx = q[0] - p[0], dy = q[1] - p[1], u = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy))); if (Math.hypot(p[0] + dx * u - x, p[1] + dy * u - y) < HW + 22) near = true; } if (near) continue;
      ctx.fillStyle = 'rgba(30,70,30,.22)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 7, 11, 5, 0, 0, 7); ctx.fill(); ctx.fillStyle = k % 3 ? '#4fae6e' : '#3f9a5f'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.beginPath(); ctx.arc(x - 3, y - 3, 4, 0, 7); ctx.fill(); }
    const [a, b] = tr, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -Math.sin(ang), ny = Math.cos(ang); for (let r = 0; r < 2; r++) for (let k = -3; k < 3; k++) { ctx.fillStyle = (k + r) % 2 ? '#fff' : '#352d5c'; ctx.save(); ctx.translate(a[0] + nx * (k + 0.5) * 10, a[1] + ny * (k + 0.5) * 10); ctx.rotate(ang); ctx.fillRect(-5 + r * 5, -5, 5, 10); ctx.restore(); }
    g.c.forEach((c, i) => { car(ctx, c, i ? '#e8536f' : '#7b68c8'); });
    g.c.forEach((c, i) => { const y = i ? 70 : H - 70; ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.roundRect(W / 2 - 46, y - 12, 92, 24, 12); ctx.fill(); ctx.fillStyle = i ? '#e8536f' : '#6c58bf'; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.save(); ctx.translate(W / 2, y); if (i) ctx.rotate(Math.PI); ctx.fillText(T('Vòng ', 'Lap ') + Math.min(LAPS, c.lap + 1) + '/' + LAPS, 0, 1); ctx.restore(); });
  }
});
