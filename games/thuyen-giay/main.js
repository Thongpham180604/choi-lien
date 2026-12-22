// Thuyền Giấy – lái chiếc thuyền giấy xuôi dòng suối, lượn qua các cổng phao để ghi điểm, né đá và khúc gỗ.
import { arcade, Hub, T, text, panel, rand, clamp } from './arcade.js';
// [w21] 4 mức độ khó (Thường giữ bảng kỷ lục cũ 'default'); hệ số k tăng tốc độ/mật độ, Khó/Siêu khó thêm luật ép (xem g.k, g.dk)
const DIFF = [['easy', 'Dễ', 'Easy'], ['default', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['expert', 'Siêu khó', 'Expert']], DK = { easy: 0.72, default: 1, hard: 1.35, expert: 1.75 };
let W = 360, H = 600, BY = H - 120;
function relay() { BY = H - 120; } // [w20] sân co giãn
const BIOMES = [['Đồng cỏ', 'Meadow', '#8bd096', '#6fc286', '#7cc3e8'], ['Rừng thu', 'Autumn wood', '#e2b36a', '#d08c48', '#76b6d8'], ['Hoàng hôn', 'Sunset', '#d79bb0', '#c27896', '#8aa8e0'], ['Đêm đom đóm', 'Firefly night', '#3f6b5a', '#2f5547', '#3d5f9a'], ['Tuyết trắng', 'Snowfield', '#eef3f8', '#d5e1ec', '#8cc4e6']];
const biome = (g) => BIOMES[Math.floor(g.dist / 8000) % BIOMES.length];
const RA = [0, 0];
function riverAt(g, y) { const s = g.dist + (BY - y); const c = W / 2 + Math.sin(s / 260) * 60 + Math.sin(s / 97) * 22, w = Math.max(170, 270 - g.dist / 120); RA[0] = c - w / 2; RA[1] = c + w / 2; return RA; }
const LX = new Float32Array(100), RX = new Float32Array(100);
arcade({
  modes: DIFF, defMode: 'default',
  fluid: { minH: 470, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  W, H,
  perks: [['life', '❤️', 'Thuyền bền', 'Sturdy boat', '+1 tim', '+1 heart', 2, 120], ['steer', '🧭', 'Lái mượt', 'Smooth steering', 'Lái nhạy hơn 15%', '15% sharper steering', 3, 50], ['gate', '🚩', 'Cổng rộng', 'Wide gates', 'Cổng phao rộng hơn 8%', 'Gates 8% wider', 3, 60]],
  coins: (score) => score / 15,
  sub: () => T('Kéo ngang (hoặc ← →) để lái · qua cổng phao để ghi điểm', 'Drag sideways (or ← →) to steer · pass through buoy gates'),
  init: (mode, api) => ({ k: DK[mode] || 1, dk: mode, steer: 1 + api.perk('steer') * 0.15, gw: 1 + api.perk('gate') * 0.08, x: W / 2, vx: 0, dist: 0, sp: 150, obs: [], nextObs: 200, gates: 0, streak: 0, best: 0, lives: 3 + api.perk('life') + (mode === 'easy' ? 1 : mode === 'expert' ? -1 : 0), inv: 0, drag: null, tilt: 0, ripples: [], maxL: 3 + api.perk('life') + (mode === 'easy' ? 1 : mode === 'expert' ? -1 : 0), boost: 0, bi: 0, banner: null }),
  down(x, y, g) { g.drag = [x, g.x]; },
  move(x, y, d, g) { if (d && g.drag) g.tx = g.drag[1] + (x - g.drag[0]) * 1.3; },
  up(x, y, g) { g.drag = null; g.tx = null; },
  update(dt, g, api) {
    g.sp = Math.min(380 * (g.k > 1 ? 1 + (g.k - 1) * 0.5 : 1), (150 + g.dist / 45) * (0.8 + 0.2 * g.k)) * (g.boost > 0 ? 1.45 : 1); g.boost = Math.max(0, g.boost - dt); const dy = g.sp * dt; g.dist += dy;
    const bi = Math.floor(g.dist / 8000); if (bi !== g.bi) { g.bi = bi; const b = biome(g); g.banner = [T(b[0], b[1]) + ' · ' + Math.floor(g.dist / 10) + ' m', 2.2]; Hub.sound.play('unlock'); g.bonus = (g.bonus || 0) + 50; } if (g.banner && (g.banner[1] -= dt) <= 0) g.banner = null;
    const h = api.held, k = (h.has('ArrowRight') || h.has('KeyD') ? 1 : 0) - (h.has('ArrowLeft') || h.has('KeyA') ? 1 : 0);
    if (g.tx != null) g.vx = clamp((g.tx - g.x) * 8, -330, 330); else g.vx += (k * 900 * g.steer - g.vx * 4) * dt;
    g.x += g.vx * dt; g.tilt = g.vx / 330;
    const [l, r] = riverAt(g, BY); if (g.x < l + 14 || g.x > r - 14) { g.x = clamp(g.x, l + 14, r - 14); if (g.boost <= 0) bump(g, api, T('Đụng bờ!', 'Hit the bank!')); }
    // sinh vật cản/cổng
    g.nextObs -= dy; if (g.nextObs <= 0) { g.nextObs = rand(120, 200) * (1 - Math.min(0.35, g.dist * g.k / 30000)) / Math.sqrt(g.k); const [a, b] = riverAt(g, -40), r0 = Math.random();
      if (r0 < 0.45) { const gw = Math.max(70, 110 - g.dist / 400) * g.gw, cx = rand(a + gw / 2 + 12, b - gw / 2 - 12); g.obs.push({ t: 'gate', x: cx, y: -40, w: gw }); }
      else if (r0 < 0.8) g.obs.push({ t: 'rock', x: rand(a + 20, b - 20), y: -40, r: rand(14, 22) });
      else if (r0 < 0.9 || g.dist < 3000) { const w = rand(70, 110); g.obs.push({ t: 'log', x: rand(a + w / 2, b - w / 2), y: -40, w, vx: rand(-30, 30) }); }
      else g.obs.push({ t: 'duck', x: rand(a + 20, b - 20), y: -40, r: 13, vx: (Math.random() < 0.5 ? -1 : 1) * rand(50, 80), w: 26 });
      const r1 = Math.random(), x1 = rand(a + 24, b - 24); if (r1 < 0.16) g.obs.push({ t: 'coin', x: x1, y: -110, r: 10 }); else if (r1 < 0.2) g.obs.push({ t: 'boost', x: x1, y: -110, r: 14 }); else if (r1 < 0.225 && g.lives < g.maxL) g.obs.push({ t: 'lotus', x: x1, y: -110, r: 14 }); }
    for (const o of g.obs) { o.y += dy; if (o.vx && o.t === 'duck') { o.x += o.vx * dt; const [a, b] = riverAt(g, o.y); if (o.x < a + 14 || o.x > b - 14) o.vx *= -1; } else if (o.vx) { o.x += o.vx * dt; const [a, b] = riverAt(g, o.y); if (o.x - o.w / 2 < a || o.x + o.w / 2 > b) o.vx *= -1; }
      if (o.done) continue;
      if (o.t === 'gate' && o.y > BY) { o.done = true; if (Math.abs(g.x - o.x) < o.w / 2 - 6) { g.gates++; g.streak++; const pts = 10 * Math.min(5, 1 + Math.floor(g.streak / 5)); g.bonus = (g.bonus || 0) + pts; api.P.text(o.x, BY - 30, '+' + pts, '#3fb47a'); Hub.sound.play('bonus'); if (g.streak >= 20) Hub.unlock('streak'); } else { g.streak = 0; Hub.sound.tone(220, 0.08, 'sine', 0.06); } }
      if (o.t === 'gate' && Math.abs(o.y - BY) < 10 && (Math.abs(g.x - (o.x - o.w / 2)) < 16 || Math.abs(g.x - (o.x + o.w / 2)) < 16)) { o.done = true; g.streak = 0; bump(g, api, T('Va phao!', 'Hit a buoy!')); }
      if (o.t === 'rock' && Math.hypot(o.x - g.x, o.y - BY) < o.r + 12) { o.done = true; bump(g, api, T('Va đá!', 'Hit a rock!')); }
      if (o.t === 'log' && Math.abs(o.y - BY) < 16 && Math.abs(g.x - o.x) < o.w / 2 + 8) { o.done = true; bump(g, api, T('Va khúc gỗ!', 'Hit a log!')); }
      if (o.t === 'duck' && Math.hypot(o.x - g.x, o.y - BY) < o.r + 12) { o.done = true; bump(g, api, T('Va vịt!', 'Bumped a duck!')); }
      if ((o.t === 'coin' || o.t === 'boost' || o.t === 'lotus') && Math.hypot(o.x - g.x, o.y - BY) < o.r + 14) { o.done = true; o.gone = true;
        if (o.t === 'coin') { g.bonus = (g.bonus || 0) + 15; api.P.text(o.x, BY - 30, '+15', '#c99a2e'); Hub.sound.tone(1100, 0.06, 'sine', 0.06); }
        if (o.t === 'boost') { g.boost = 3; g.inv = Math.max(g.inv, 3.2); api.P.text(o.x, BY - 30, T('Dòng xiết!', 'Rapids!'), '#4a8fe0'); Hub.sound.play('bonus'); }
        if (o.t === 'lotus') { g.lives = Math.min(g.maxL, g.lives + 1); api.P.text(o.x, BY - 30, '+❤', '#e8536f'); Hub.sound.play('unlock'); } api.P.burst(o.x, o.y, '#fff', 10, 100, 0); } }
    g.obs = g.obs.filter((o) => o.y < H + 50 && !o.gone); g.inv = Math.max(0, g.inv - dt);
    if (Math.random() < dt * 8) g.ripples.push({ x: g.x + rand(-6, 6), y: BY + 18, t: 0 }); for (const r of g.ripples) { r.t += dt; r.y += dy; } g.ripples = g.ripples.filter((r) => r.t < 1);
    if (g.dist >= 10000) Hub.unlock('d10k');
  },
  draw(ctx, g, api) {
    const B = biome(g); ctx.fillStyle = B[2]; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = B[3]; for (let i = 0; i < 26; i++) { const y = ((i * 131 + g.dist) % (H + 40)) - 20, x = (i * 71) % W; ctx.beginPath(); ctx.arc(x, y, 6 + (i % 3) * 3, 0, 7); ctx.fill(); }
    const NS = Math.min(100, Math.ceil(H / 10) + 2); for (let i = 0; i < NS; i++) { const y = -10 + i * 10, r = riverAt(g, y); LX[i] = r[0]; RX[i] = r[1]; }
    // cây/bụi trên bờ (cuộn theo quãng đường)
    for (let k = -1; k < 9; k++) { const id = Math.floor(g.dist / 90) + k, y = BY - (id * 90 - g.dist) + 0; if (y < -30 || y > H + 30) continue; const h1 = (id * 9301 + 49297) % 233280 / 233280, side = h1 < 0.5 ? 0 : 1, yi = Math.max(0, Math.min(NS - 1, Math.round((y + 10) / 10))), bx = side ? RX[yi] + 18 + h1 * 40 : LX[yi] - 18 - h1 * 40;
      if (bx < -20 || bx > W + 20) continue; const sz = 12 + h1 * 10; ctx.fillStyle = 'rgba(30,40,30,.18)'; ctx.beginPath(); ctx.ellipse(bx + 4, y + sz * 0.6, sz, sz * 0.4, 0, 0, 7); ctx.fill(); ctx.fillStyle = B[3]; ctx.beginPath(); ctx.arc(bx, y, sz, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(bx - sz * 0.3, y - sz * 0.35, sz * 0.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.beginPath(); for (let i = 0; i < NS; i++) ctx.lineTo(LX[i] - 6, -10 + i * 10); for (let i = NS - 1; i >= 0; i--) ctx.lineTo(RX[i] + 6, -10 + i * 10); ctx.fill();
    ctx.fillStyle = B[4]; ctx.beginPath(); for (let i = 0; i < NS; i++) ctx.lineTo(LX[i], -10 + i * 10); for (let i = NS - 1; i >= 0; i--) ctx.lineTo(RX[i], -10 + i * 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); for (let i = 0; i < NS; i++) ctx.lineTo(LX[i] + (RX[i] - LX[i]) * 0.28, -10 + i * 10); for (let i = NS - 1; i >= 0; i--) ctx.lineTo(RX[i] - (RX[i] - LX[i]) * 0.28, -10 + i * 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < NS; i++) ctx.lineTo(LX[i] + 2, -10 + i * 10); ctx.stroke(); ctx.beginPath(); for (let i = 0; i < NS; i++) ctx.lineTo(RX[i] - 2, -10 + i * 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(40,60,90,.18)'; ctx.lineWidth = 6; ctx.beginPath(); for (let i = 0; i < NS; i++) ctx.lineTo(LX[i] + 6, -10 + i * 10); ctx.stroke(); ctx.beginPath(); for (let i = 0; i < NS; i++) ctx.lineTo(RX[i] - 6, -10 + i * 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; for (let i = 0; i < 14; i++) { const y = ((i * 97 + g.dist * 1.1) % (H + 20)) - 10, [a, b] = riverAt(g, y), x = a + ((i * 53) % 100) / 100 * (b - a); ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.quadraticCurveTo(x, y - 4, x + 10, y); ctx.stroke(); }
    for (const r of g.ripples) { ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 - r.t * 0.5) + ')'; ctx.beginPath(); ctx.arc(r.x, r.y, 4 + r.t * 14, 0, Math.PI); ctx.stroke(); }
    for (const o of g.obs) {
      if (o.t === 'gate') { for (const s of [-1, 1]) { const x = o.x + s * o.w / 2; const bob = Math.sin(api.t * 3 + x * 0.1) * 1.5; ctx.fillStyle = 'rgba(30,40,70,.2)'; ctx.beginPath(); ctx.ellipse(x + 2, o.y + 6, 10, 4, 0, 0, 7); ctx.fill(); ctx.fillStyle = o.done ? '#c9bff0' : '#e8536f'; ctx.beginPath(); ctx.arc(x, o.y + bob, 9, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(x - 9, o.y - 2 + bob, 18, 4); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.arc(x - 3, o.y - 4 + bob, 2.4, 0, 7); ctx.fill(); } ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(o.x - o.w / 2 + 10, o.y); ctx.lineTo(o.x + o.w / 2 - 10, o.y); ctx.stroke(); ctx.setLineDash([]); }
      if (o.t === 'rock') { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(o.x, o.y + 3, o.r + 4 + Math.sin(api.t * 5 + o.x) * 1.5, o.r * 0.8 + 3, 0, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(30,40,70,.25)'; ctx.beginPath(); ctx.ellipse(o.x + 3, o.y + 4, o.r, o.r * 0.75, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#8b86a3'; ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r, o.r * 0.8, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#aaa5c0'; ctx.beginPath(); ctx.ellipse(o.x - o.r * 0.2, o.y - o.r * 0.25, o.r * 0.6, o.r * 0.4, 0, 0, 7); ctx.fill(); }
      if (o.t === 'coin') { const sx = Math.abs(Math.sin(api.t * 4 + o.x)); ctx.fillStyle = '#d99a1e'; ctx.beginPath(); ctx.ellipse(o.x, o.y + 1.5, 10 * sx + 1, 10, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 10 * sx + 1, 10, 0, 0, 7); ctx.fill(); }
      if (o.t === 'boost') { ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 3; k++) { const yy = o.y - 10 + k * 9 - (api.t * 30 % 9); ctx.beginPath(); ctx.moveTo(o.x - 12, yy + 8); ctx.lineTo(o.x, yy); ctx.lineTo(o.x + 12, yy + 8); ctx.lineTo(o.x + 12, yy + 12); ctx.lineTo(o.x, yy + 4); ctx.lineTo(o.x - 12, yy + 12); ctx.fill(); } }
      if (o.t === 'lotus') { ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.arc(o.x, o.y, 15, 0.4, 6.0); ctx.lineTo(o.x, o.y); ctx.fill(); ctx.fillStyle = '#f6a6c5'; for (let k = 0; k < 5; k++) { const a = k * 1.256 - 1.57; ctx.beginPath(); ctx.ellipse(o.x + Math.cos(a) * 5, o.y + Math.sin(a) * 5, 5, 3, a, 0, 7); ctx.fill(); } ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(o.x, o.y, 3, 0, 7); ctx.fill(); }
      if (o.t === 'duck') { const f = o.vx < 0 ? -1 : 1; ctx.save(); ctx.translate(o.x, o.y); ctx.scale(f, 1); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 2, 14, 9, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(8, -6, 6.5, 0, 7); ctx.fill(); ctx.fillStyle = '#f29c3c'; ctx.beginPath(); ctx.moveTo(13, -6); ctx.lineTo(19, -4); ctx.lineTo(13, -2); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(10, -7.5, 1.4, 0, 7); ctx.fill(); ctx.restore(); }
      if (o.t === 'log') { ctx.fillStyle = '#8a6440'; ctx.beginPath(); ctx.roundRect(o.x - o.w / 2, o.y - 9, o.w, 18, 9); ctx.fill(); ctx.strokeStyle = 'rgba(60,40,20,.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(o.x - o.w / 2 + 10, o.y - 3); ctx.lineTo(o.x + o.w / 4, o.y - 3); ctx.moveTo(o.x - o.w / 4, o.y + 3); ctx.lineTo(o.x + o.w / 2 - 12, o.y + 3); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(o.x - o.w / 2 + 8, o.y - 8, o.w - 16, 3); ctx.fillStyle = '#c99a6a'; ctx.beginPath(); ctx.ellipse(o.x + o.w / 2 - 4, o.y, 5, 8, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a6440'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(o.x + o.w / 2 - 4, o.y, 2.5, 4, 0, 0, 7); ctx.stroke(); } }
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; for (let k = 0; k < 2; k++) { const s2 = k ? 1 : -1; ctx.beginPath(); ctx.moveTo(g.x + s2 * 10, BY + 14); ctx.quadraticCurveTo(g.x + s2 * 22, BY + 40, g.x + s2 * (34 + g.sp * 0.05), BY + 80); ctx.stroke(); }
    if (!(g.inv > 0 && Math.floor(g.inv * 12) % 2)) { ctx.save(); ctx.translate(g.x, BY); ctx.rotate(g.tilt * 0.4);
      ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.ellipse(2, 6, 18, 24, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(14, 6); ctx.lineTo(8, 20); ctx.lineTo(-8, 20); ctx.lineTo(-14, 6); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#e6e0f5'; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 20); ctx.lineTo(-8, 20); ctx.lineTo(-14, 6); ctx.fill(); ctx.strokeStyle = '#c9bff0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 20); ctx.moveTo(-14, 6); ctx.lineTo(14, 6); ctx.stroke(); ctx.fillStyle = '#f6f3ff'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(9, 4); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#b8acdf'; ctx.stroke(); if (g.boost > 0) { ctx.strokeStyle = 'rgba(74,143,224,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 28, 0, 7); ctx.stroke(); } ctx.restore(); }
    if (g.bi % BIOMES.length === 3) { ctx.fillStyle = '#f7e77a'; for (let i = 0; i < 18; i++) { const x = (i * 83 + Math.sin(api.t + i) * 20) % W, y = (i * 137 + g.dist * 0.6) % H; ctx.globalAlpha = 0.4 + 0.4 * Math.sin(api.t * 3 + i); ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    if (g.boost > 0) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; for (let i = 0; i < 8; i++) { const x = (i * 47 + 13) % W, y = (api.t * 900 + i * 113) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 30); ctx.stroke(); } }
    if (g.banner) { ctx.globalAlpha = Math.min(1, g.banner[1]); panel(ctx, 50, 140, W - 100, 44, 22, 'rgba(255,255,255,.92)'); text(ctx, g.banner[0], W / 2, 168, 15, '#352d5c', 'center', 900); ctx.globalAlpha = 1; }
    panel(ctx, 8, 8, W - 16, 36, 12, 'rgba(255,255,255,.85)');
    text(ctx, '🚩 ' + score(g), 20, 32, 16, '#352d5c', 'left', 900); text(ctx, Math.floor(g.dist / 10) + ' m', W / 2, 32, 13, '#655e85', 'center', 800); text(ctx, '❤'.repeat(g.lives), W - 20, 32, 14, '#e8536f', 'right', 400);
    if (g.streak >= 5) text(ctx, '×' + Math.min(5, 1 + Math.floor(g.streak / 5)), W - 20, 64, 15, '#3fb47a', 'right', 900);
  }
});
const score = (g) => Math.floor(g.dist / 10) + (g.bonus || 0);
function bump(g, api, why) { if (g.inv > 0) return; g.lives--; g.inv = 1.4; g.streak = 0; api.shake(6); Hub.vibrate(60); Hub.sound.play('error'); api.P.text(g.x, BY - 40, why, '#e8536f'); if (g.lives <= 0) api.end(score(g), { title: T('Thuyền ướt sũng rồi!', 'The boat is soaked!'), lines: [T('Quãng đường ', 'Distance ') + Math.floor(g.dist / 10) + ' m', T('Qua cổng: ', 'Gates: ') + g.gates] }); }
