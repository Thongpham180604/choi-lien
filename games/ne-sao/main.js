// Né Mưa Sao – lướt Bông qua những màn mưa đạn sao rực rỡ. Chỉ chấm tim nhỏ giữa người mới bị trúng – hãy luồn lách thật khéo!
import { arcade, Hub, T, text, panel, rand, bong, clamp } from './arcade.js';
import { layer, icon, hud } from './kit.js';
let W = 360, H = 600, CX = W / 2; const MAXB = 520, CY = 120;
// [w20] sân co giãn: bệ phát sao giữa sân, nút bom bám góc dưới phải
function relay() { CX = W / 2; BOMBB[0] = W - 58; BOMBB[1] = H - 58; }
const PAT = ['ring', 'spiral', 'aim', 'rain', 'flower', 'cross'];
function emit(g, x, y, a, sp, c, r = 5) { if (g.b.length < MAXB) g.b.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, c, r }); }
const PN = { ring: ['Vòng nổ', 'Burst ring'], spiral: ['Xoắn ốc', 'Spiral'], aim: ['Ngắm bắn', 'Aimed fan'], rain: ['Mưa sao', 'Star rain'], flower: ['Hoa nở', 'Bloom'], cross: ['Gọng kìm', 'Pincer'] };
function pattern(g, e, dt) { e.pt += dt; const lv = 1 + g.t / 40, k = e.pat, ex = e.x, ey = e.y;
  if (k === 'ring') { if ((e.cool -= dt) <= 0) { e.cool = 1.1 / lv; const n = 14 + Math.floor(lv * 4), off = rand(0, 1); for (let i = 0; i < n; i++) emit(g, ex, ey, (i + off) / n * 6.283, 90 + lv * 12, 0); } }
  if (k === 'spiral') { if ((e.cool -= dt) <= 0) { e.cool = 0.07 / Math.sqrt(lv); e.spin += 0.37; for (let j = 0; j < 3; j++) emit(g, ex, ey, e.spin + j * 2.094, 110 + lv * 10, 1); } }
  if (k === 'aim') { if ((e.cool -= dt) <= 0) { e.cool = 0.75 / lv; const a = Math.atan2(g.py - ey, g.px - ex); for (let j = -2; j <= 2; j++) emit(g, ex, ey, a + j * 0.18, 160 + lv * 15, 2, 6); } }
  if (k === 'rain') { if ((e.cool -= dt) <= 0) { e.cool = 0.09 / lv; emit(g, rand(0, W), -10, Math.PI / 2 + rand(-0.15, 0.15), rand(120, 190) + lv * 10, 3, 4); } }
  if (k === 'flower') { if ((e.cool -= dt) <= 0) { e.cool = 0.16 / Math.sqrt(lv); e.spin += 0.11; const n = 6; for (let i = 0; i < n; i++) emit(g, ex, ey, e.spin * (i % 2 ? 1 : -1) + i / n * 6.283, 100 + lv * 8, 4); } }
  if (k === 'cross') { if ((e.cool -= dt) <= 0) { e.cool = 0.5 / lv; for (const x of [40, W - 40]) { const a = Math.atan2(g.py - 60, g.px - x); for (let j = 0; j < 3; j++) emit(g, x, 60, a + (j - 1) * 0.12, 150 + lv * 12, 5, 5); } } }
  if (e.pt > 7) { e.pt = 0; let n; do n = PAT[Math.floor(Math.random() * PAT.length)]; while (g.em.some((o) => o.pat === n)); e.pat = n; e.cool = 0.6; g.wave++; g.banner = [T(...PN[n]), 1.4]; } }
function sky(c, W, H) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#16122e'); g.addColorStop(0.6, '#2c2150'); g.addColorStop(1, '#45305e'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [x, y, r, col] of [[90, 160, 170, 'rgba(123,104,200,.20)'], [290, 420, 200, 'rgba(232,83,111,.10)']]) { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, W, H); } }
// phụ trợ: trong chế độ song tấu (sau 50 s) bộ phát thứ hai chỉ dùng mẫu thưa để vẫn có đường luồn
const BOMBB = [W - 58, H - 58, 50, 50];
const COL = ['#f2c14e', '#a17be8', '#e8536f', '#5ad8d0', '#f6a6c5', '#f29c3c'];
arcade({
  fluid: { minH: 470, maxW: 820, maxH: 820 }, layout(w, h) { W = w; H = h; if (typeof relay === 'function') relay(); },
  perks: [['shield', '🛡️', 'Khiên sao', 'Star shield', 'Đỡ được 1 lần trúng mỗi ván', 'Absorb one hit per game', 2, 150], ['small', '🔹', 'Nhỏ gọn', 'Tiny heart', 'Vùng bị trúng nhỏ hơn 12%', 'Hitbox 12% smaller', 3, 60], ['star', '⭐', 'Mưa sao', 'Star shower', 'Ngôi sao xuất hiện thường hơn', 'Stars appear more often', 3, 40]],
  coins: (score) => score / 40,
  W, H, modes: [['normal', 'Thường', 'Normal'], ['hard', 'Khó', 'Hard'], ['hell', 'Ác mộng', 'Nightmare']],
  sub: () => T('Kéo ở bất kỳ đâu để lướt (hoặc mũi tên) · Shift đi chậm · 3 ngôi sao = 1 bom (X / nút 💥)', 'Drag anywhere to glide (or arrows) · Shift to slow · 3 stars = 1 bomb (X / 💥 button)'),
  init: (mode, api) => ({ bombs: 1, sc: 0, banner: null, flash: 0, em: [{ pat: 'ring', pt: 0, cool: 1, spin: 0, x: CX, y: CY }], shield: api.perk('shield'), hb: 3 * (1 - api.perk('small') * 0.12), starK: 1 - api.perk('star') * 0.2, inv: 0, px: W / 2, py: H - 120, b: [], t: 0, pat: 'ring', pt: 0, cool: 1, spin: 0, ex: CX, ey: CY, drag: null, stars: [], got: 0, graze: 0, wave: 0, hard: mode !== 'normal', hell: mode === 'hell', starT: 2 }),
  down(x, y, g, api) { if (x > BOMBB[0] - 10 && y > BOMBB[1] - 10 && g.bombs > 0) return bomb(g, api); g.drag = [x, y, g.px, g.py]; },
  key(c, g, api) { if (c === 'KeyX' || c === 'Space' || c === 'KeyB') bomb(g, api); },
  move(x, y, d, g) { if (d && g.drag) { g.px = Math.max(8, Math.min(W - 8, g.drag[2] + (x - g.drag[0]) * 1.2)); g.py = Math.max(60, Math.min(H - 10, g.drag[3] + (y - g.drag[1]) * 1.2)); } },
  up(x, y, g) { g.drag = null; },
  update(dt, g, api) {
    const sdt = g.hell ? dt * (1.45 + Math.min(0.3, g.t / 300)) : g.hard ? dt * 1.3 : dt; g.t += dt; const h = api.held, sp = h.has('ShiftLeft') || h.has('ShiftRight') ? 90 : 220;
    g.px += ((h.has('ArrowRight') || h.has('KeyD') ? 1 : 0) - (h.has('ArrowLeft') || h.has('KeyA') ? 1 : 0)) * sp * dt; g.py += ((h.has('ArrowDown') || h.has('KeyS') ? 1 : 0) - (h.has('ArrowUp') || h.has('KeyW') ? 1 : 0)) * sp * dt;
    g.px = Math.max(8, Math.min(W - 8, g.px)); g.py = Math.max(60, Math.min(H - 10, g.py));
    g.ex = CX + Math.sin(g.t * 0.7) * 110; g.ey = CY + Math.sin(g.t * 1.3) * 30; g.em[0].x = g.ex; g.em[0].y = g.ey;
    // [w21] Ác mộng: song tấu từ giây 25, tam tấu (thêm bệ phóng trên đỉnh) từ giây 60
    if (g.hell && g.t > 60 && g.em.length === 2) { g.em.push({ pat: PAT.find((n) => !g.em.some((o) => o.pat === n)) || 'ring', pt: 2, cool: 1.5, spin: 0, x: CX, y: 70 }); g.banner = [T('Tam tấu!', 'Trio!'), 1.6]; Hub.sound.play('unlock'); }
    if (g.em[2]) { g.em[2].x = CX + Math.sin(g.t * 0.5) * (W / 2 - 40); g.em[2].y = 70; }
    if (g.t > (g.hell ? 25 : 50) && g.em.length < 2) { g.em.push({ pat: 'flower', pt: 3.5, cool: 1.5, spin: 0, x: W - g.ex, y: g.ey }); g.banner = [T('Song tấu!', 'Duet!'), 1.6]; Hub.sound.play('unlock'); }
    if (g.em[1]) { g.em[1].x = W - g.ex; g.em[1].y = CY + Math.cos(g.t * 1.1) * 30; }
    g.em.forEach((e, i) => pattern(g, e, i ? sdt * (i === 2 ? 0.4 : 0.55) : sdt)); if (g.banner && (g.banner[1] -= dt) <= 0) g.banner = null; g.flash = Math.max(0, g.flash - dt * 2);
    for (const b of g.b) { b.x += b.vx * sdt; b.y += b.vy * sdt; const d2 = (b.x - g.px) ** 2 + (b.y - g.py) ** 2;
      if (d2 < (b.r + g.hb) ** 2 && g.inv <= 0) { if (g.shield > 0) { g.shield--; g.inv = 1.5; g.b = g.b.filter((q) => (q.x - g.px) ** 2 + (q.y - g.py) ** 2 > 90 ** 2); Hub.sound.play('boom'); api.shake(5); api.P.burst(g.px, g.py, '#5ad8d0', 20, 160, 0); break; } return over(g, api); } if (d2 < (b.r + 14) ** 2 && !b.gz) { b.gz = 1; g.graze++; if (g.graze % 10 === 0) Hub.sound.tone(1200, 0.03, 'sine', 0.03); } }
    g.inv = Math.max(0, g.inv - dt); g.b = g.b.filter((b) => b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);
    if ((g.starT -= dt) <= 0) { g.starT = rand(2, 4) * g.starK; g.stars.push({ x: rand(30, W - 30), y: rand(250, H - 40), t: 0 }); }
    for (const s of g.stars) { s.t += dt; if ((s.x - g.px) ** 2 + (s.y - g.py) ** 2 < 22 ** 2) { s.got = 1; g.got++; Hub.sound.play('bonus'); if (g.got % 3 === 0 && g.bombs < 3) { g.bombs++; Hub.toast(T('💥 +1 bom sao', '💥 +1 star bomb')); } api.P.burst(s.x, s.y, '#f2c14e', 10, 120, 0); } }
    g.stars = g.stars.filter((s) => !s.got && s.t < 7);
    if (g.t >= 60) Hub.unlock('t60'); if (g.t >= 120) Hub.unlock('t120'); if (g.graze >= 300) Hub.unlock('graze');
  },
  draw(ctx, g, api) {
    layer(ctx, W, H, sky, 'sky');
    ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 50; i++) { const y = ((i * 89 + api.t * (20 + (i % 3) * 15)) % H); ctx.fillRect((i * 67) % W, y, 1.5, 1.5); }
    // bộ phát
    for (const e of g.em) { const ex = e.x ?? g.ex, ey = e.y ?? g.ey; ctx.fillStyle = 'rgba(108,88,191,.25)'; ctx.beginPath(); ctx.arc(ex, ey, 32 + Math.sin(api.t * 4) * 3, 0, 7); ctx.fill(); ctx.fillStyle = '#6c58bf'; ctx.beginPath(); ctx.arc(ex, ey, 22, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(201,191,240,.7)'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = api.t * 2 + k * 1.047; ctx.moveTo(ex + Math.cos(a) * 25, ey + Math.sin(a) * 25); ctx.lineTo(ex + Math.cos(a) * 31, ey + Math.sin(a) * 31); } ctx.stroke(); ctx.fillStyle = '#c9bff0'; ctx.beginPath(); ctx.arc(ex, ey, 12 + Math.sin(api.t * 8) * 3, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - 3, ey - 3, 3.5, 0, 7); ctx.fill(); }
    for (const s of g.stars) { const fade = s.t > 5.5 ? (Math.floor(s.t * 8) % 2 ? 0.35 : 1) : 1; ctx.globalAlpha = 0.25 * fade; ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(s.x, s.y, 17 + Math.sin(api.t * 5) * 2, 0, 7); ctx.fill(); ctx.globalAlpha = fade; icon(ctx, 'star', s.x, s.y, 12, { rot: Math.sin(api.t * 3 + s.x) * 0.3 }); ctx.globalAlpha = 1; }
    ctx.globalAlpha = 0.22; for (let c = 0; c < COL.length; c++) { ctx.fillStyle = COL[c]; ctx.beginPath(); for (const b of g.b) if (b.c === c) { ctx.moveTo(b.x + b.r * 1.9, b.y); ctx.arc(b.x, b.y, b.r * 1.9, 0, 6.283); } ctx.fill(); } ctx.globalAlpha = 1;
    for (let c = 0; c < COL.length; c++) { ctx.fillStyle = COL[c]; ctx.beginPath(); for (const b of g.b) if (b.c === c) { ctx.moveTo(b.x + b.r, b.y); ctx.arc(b.x, b.y, b.r, 0, 6.283); } ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); for (const b of g.b) { ctx.moveTo(b.x + b.r * 0.4, b.y); ctx.arc(b.x, b.y, b.r * 0.4, 0, 6.283); } ctx.fill();
    if (g.shield > 0 || g.inv > 0) { ctx.strokeStyle = 'rgba(90,216,208,' + (g.inv > 0 ? 0.3 + 0.3 * Math.sin(api.t * 20) : 0.6) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g.px, g.py, 19, 0, 7); ctx.stroke(); } bong(ctx, g.px, g.py, 12, {}); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(g.px, g.py, 3, 0, 7); ctx.fill();
    if (g.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${g.flash * 0.6})`; ctx.fillRect(0, 0, W, H); }
    if (api.state === 'run') { const q = tpx(ctx); BOMBB[2] = BOMBB[3] = clamp(84 * ctlK() / q, 50, 160); BOMBB[0] = W - BOMBB[2] - 18 / q; BOMBB[1] = H - BOMBB[2] - 18 / q; /* [w27] nút bom ≈84px thật ở góc phải dưới */ const [bx, by, bw] = BOMBB; ctx.globalAlpha = g.bombs ? 0.9 : 0.35; ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.arc(bx + bw / 2, by + bw / 2, bw / 2, 0, 7); ctx.fill(); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3 / q; ctx.stroke(); icon(ctx, 'bomb', bx + bw / 2, by + bw / 2 + bw * 0.06, bw * 0.26, { c: '#2b2148' }); text(ctx, '×' + g.bombs, bx + bw * 0.12, by + bw * 0.14, bw * 0.24, '#f2c14e', 'center', 900); ctx.globalAlpha = 1; }
    if (g.banner) { ctx.globalAlpha = Math.min(1, g.banner[1] * 2); text(ctx, g.banner[0], W / 2, 82, 16, '#f2c14e', 'center', 900); ctx.globalAlpha = 1; }
    panel(ctx, 8, 8, W - 16, 34, 12, 'rgba(255,255,255,.12)');
    hud(ctx, [['clock', g.t.toFixed(1) + 's']], 18, 31, 15, '#fff', 'left', 900); hud(ctx, [['star', String(g.got)], ['spread', String(g.graze)]], W - 18, 31, 13, '#fff', 'right', 800);
  }
});
function over(g, api) { Hub.vibrate(80); api.shake(8); api.P.burst(g.px, g.py, '#fff', 24, 180, 0); const score = Math.floor(g.t * 10) + g.got * 50 + g.graze + g.sc;
  api.end(score, { title: T('Trúng sao rồi!', 'Hit by a star!'), lines: [T('Trụ được ', 'Survived ') + g.t.toFixed(1) + ' s', T('Sao nhặt: ', 'Stars: ') + g.got + T(' · sượt qua: ', ' · grazes: ') + g.graze] }); }
function bomb(g, api) { if (g.bombs <= 0 || api.state !== 'run') return; g.bombs--; const n = g.b.length; for (let i = 0; i < g.b.length; i += 6) api.P.burst(g.b[i].x, g.b[i].y, COL[g.b[i].c], 1, 60, 0); g.b = []; g.sc += n; g.inv = Math.max(g.inv, 1); g.flash = 1; api.shake(6); Hub.sound.play('boom'); api.P.text(g.px, g.py - 24, '+' + n, '#f2c14e'); }
// [w27] tỉ lệ px thật trên màn / đơn vị game; --ctl-k: hệ số cỡ nút chung
function tpx(ctx) { const c = ctx.canvas; return Math.max(0.2, (c.clientWidth || W) / W); }
let CK = 0; function ctlK() { if (!CK) CK = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-k')) || 1; return CK * Math.min(1.4, Math.max(1, (Math.min(innerWidth, innerHeight) * 0.07 + 20) / 46)); } // nhân thêm theo cỡ màn: iPad ≈1.4×
