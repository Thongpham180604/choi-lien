// Rắn Đôi – hai chú rắn cùng săn táo trên một sân. Ăn táo dài ra; đâm vào tường, thân mình hoặc thân đối thủ là thua hiệp.
import { duel, Hub, T, text } from './duel.js';
import { baked, vignette } from './kit.js';
// Bãi cỏ dựng sẵn: ô bàn cờ hai tông xanh có bóng đổ nhẹ, hoa cỏ lấm tấm, viền hàng rào
let FIELD = null; const paintF = (c, W, H) => { const S = 20; for (let y = 0; y < H / S; y++) for (let x = 0; x < W / S; x++) { c.fillStyle = (x + y) % 2 ? '#a9d98f' : '#b7e29c'; c.fillRect(x * S, y * S, S, S); }
  c.fillStyle = 'rgba(255,255,255,.08)'; for (let y = 0; y < H / S; y++) for (let x = 0; x < W / S; x++) c.fillRect(x * S, y * S, S, 2);
  for (let i = 0; i < 70; i++) { const x = (i * 7919) % W, y = (i * 104729) % H; c.fillStyle = ['#ffffff', '#f6e27a', '#f6a6c5'][i % 3]; c.globalAlpha = 0.55; c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.strokeStyle = 'rgba(70,120,50,.5)'; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4); c.setLineDash([4, 6]); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); c.setLineDash([]); vignette(c, W, H, 0.18, '30,60,20'); };
const APPLE = baked(20, 22, (c) => { c.fillStyle = 'rgba(40,70,20,.25)'; c.beginPath(); c.ellipse(11, 19, 7, 2.5, 0, 0, 7); c.fill(); const g = c.createRadialGradient(7, 9, 1, 10, 12, 9); g.addColorStop(0, '#ff8a9c'); g.addColorStop(1, '#c8324f'); c.fillStyle = g; c.beginPath(); c.arc(7.2, 12, 6.2, 0, 7); c.arc(12.8, 12, 6.2, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(6.5, 9.5, 1.6, 2.6, -0.4, 0, 7); c.fill(); c.strokeStyle = '#6a4a2a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(10, 7); c.lineTo(11, 2.5); c.stroke(); c.fillStyle = '#3fb47a'; c.beginPath(); c.ellipse(14, 4, 3.4, 1.6, -0.5, 0, 7); c.fill(); });
let W = 360, H = 600, CW = 18, CH = 30; const S = 20, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// [w20] sân co giãn: số ô theo cỡ khung (số cột chẵn để hai rắn xuất phát giữa sân)
function relay() { CW = Math.floor(W / S / 2) * 2; CH = Math.floor(H / S); FIELD = baked(CW * S, CH * S, paintF); }
relay();
const key = (x, y) => y * CW + x;
function occupied(g) { const o = new Set(); for (const s of g.s) for (const [x, y] of s.body) o.add(key(x, y)); return o; }
function placeApple(g) { const o = occupied(g); for (let k = 0; k < 200; k++) { const x = 1 + Math.floor(Math.random() * (CW - 2)), y = 2 + Math.floor(Math.random() * (CH - 4)); if (!o.has(key(x, y)) && !g.apples.some((a) => a[0] === x && a[1] === y)) return [x, y]; } return [1, 1]; }
duel({
  net: { flip: false }, // [w25] online: sân chung, chữ giữa sân dùng chung → không xoay sân cho người bên trên
  fluid: { minH: 440, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; relay(); },
  W, H, aiSlow: true, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Vuốt trên nửa màn của mình để rẽ · P1 W A S D · P2 mũi tên', 'Swipe on your half to turn · P1 WASD · P2 arrows') : T('Vuốt hoặc dùng phím mũi tên để rẽ, dài hơn đối thủ khi hết giờ cũng thắng', 'Swipe or use arrows; longer snake at time-up also wins')),
  init: () => ({ s: [], apples: [], acc: 0, t: 0 }),
  round(g) { g.s = [{ body: [[CW / 2, CH - 4], [CW / 2, CH - 3], [CW / 2, CH - 2]], d: 0, nd: 0, grow: 0 }, { body: [[CW / 2 - 1, 3], [CW / 2 - 1, 2], [CW / 2 - 1, 1]], d: 2, nd: 2, grow: 0 }]; g.apples = []; for (let k = 0; k < 3; k++) g.apples.push(placeApple(g)); g.acc = 0; g.t = 0; },
  update(dt, g, ctl, api) {
    g.s.forEach((s, i) => { const c = ctl[i]; let nd = -1; if (Math.abs(c.x) > 0.5 && Math.abs(c.x) >= Math.abs(c.y)) nd = c.x > 0 ? 1 : 3; else if (Math.abs(c.y) > 0.5) nd = c.y > 0 ? 2 : 0; if (nd >= 0 && (nd + 2) % 4 !== s.d) s.nd = nd; });
    g.t += dt; if (g.t >= 90) { const a = g.s[0].body.length, b = g.s[1].body.length; return a === b ? api.tie(T('Hết giờ – bằng nhau!', 'Time – equal length!')) : api.point(a > b ? 0 : 1, T('Hết giờ', 'Time')); }
    g.acc += dt; const step = Math.max(0.075, 0.14 - g.t * 0.0008);
    while (g.acc >= step) { g.acc -= step;
      const heads = g.s.map((s) => { s.d = s.nd; const [hx, hy] = s.body[0]; return [hx + DIRS[s.d][0], hy + DIRS[s.d][1]]; });
      g.s.forEach((s, i) => { const h = heads[i], ai = g.apples.findIndex((a) => a[0] === h[0] && a[1] === h[1]); if (ai >= 0) { s.grow += 2; g.apples[ai] = placeApple(g); api.sound.tone(i ? 560 : 700, 0.05, 'triangle', 0.1); api.P.burst(h[0] * S + 10, h[1] * S + 10, '#e8536f', 8, 80, 0); api.P.ring(h[0] * S + 10, h[1] * S + 10, 'rgba(255,255,255,.9)', 22, 0.3); api.P.text(h[0] * S + 10, h[1] * S - 4, '+2', i ? '#ffd0da' : '#e2dbff', 13); if (i === 0 && s.body.length >= 20 && api.cpu()) Hub.unlock('long'); } });
      g.s.forEach((s) => { s.body.unshift(heads[g.s.indexOf(s)]); if (s.grow > 0) s.grow--; else s.body.pop(); });
      const occ = new Map(); g.s.forEach((s, i) => s.body.forEach(([x, y], k) => { const kk = key(x, y); occ.set(kk, (occ.get(kk) || 0) + 1); }));
      const dead = g.s.map((s) => { const [x, y] = s.body[0]; return x < 0 || y < 0 || x >= CW || y >= CH || occ.get(key(x, y)) > 1; });
      if (dead[0] || dead[1]) { g.s.forEach((s, i) => dead[i] && api.P.burst(s.body[0][0] * S + 10, s.body[0][1] * S + 10, i ? '#e8536f' : '#7b68c8', 20, 150, 0)); if (dead[0] && dead[1]) return api.tie(); return api.point(dead[0] ? 1 : 0, T('Đâm rồi!', 'Crash!')); }
    }
  },
  ai(g, dt, L = 5) { const me = g.s[1], [hx, hy] = me.body[0], occ = occupied(g); const target = g.apples.reduce((b, a) => (Math.abs(a[0] - hx) + Math.abs(a[1] - hy) < Math.abs(b[0] - hx) + Math.abs(b[1] - hy) ? a : b), g.apples[0]);
    let best = me.d, bv = -1e9; for (const d of [me.d, (me.d + 1) % 4, (me.d + 3) % 4]) { const x = hx + DIRS[d][0], y = hy + DIRS[d][1]; if (x < 0 || y < 0 || x >= CW || y >= CH || occ.has(key(x, y))) continue; let free = 0; for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < CW && b < CH && !occ.has(key(a, b))) free++; } const v = -(Math.abs(target[0] - x) + Math.abs(target[1] - y)) + free * (L >= 6 ? 3 : 2) + Math.random() * (L <= 3 ? 3 : 1); if (v > bv) { bv = v; best = d; } }
    return { x: DIRS[best][0], y: DIRS[best][1], a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#8fc57a'; ctx.fillRect(0, 0, W, H); FIELD(ctx);
    for (const [x, y] of g.apples) { const b = Math.sin(t * 5 + x + y) * 1.2; ctx.save(); ctx.translate(x * S, y * S + b - 1); APPLE(ctx); ctx.restore(); }
    // thân rắn: nét liền bo tròn nối tâm các đốt (bóng đổ → thân → vệt sáng), đầu có mắt nhìn theo hướng đi
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    g.s.forEach((s, i) => { const c = i ? ['#e8536f', '#f7a1b5', '#b33652'] : ['#6c58bf', '#b3a6ee', '#4b3b99'], B = s.body; if (!B.length) return;
      const path = (ox, oy) => { ctx.beginPath(); ctx.moveTo(B[0][0] * S + 10 + ox, B[0][1] * S + 10 + oy); for (let k = 1; k < B.length; k++) { if (Math.abs(B[k][0] - B[k - 1][0]) + Math.abs(B[k][1] - B[k - 1][1]) > 1) ctx.moveTo(B[k][0] * S + 10 + ox, B[k][1] * S + 10 + oy); else ctx.lineTo(B[k][0] * S + 10 + ox, B[k][1] * S + 10 + oy); } };
      path(2, 3); ctx.strokeStyle = 'rgba(30,60,20,.22)'; ctx.lineWidth = 16; ctx.stroke(); path(0, 0); ctx.strokeStyle = c[2]; ctx.lineWidth = 17; ctx.stroke(); ctx.strokeStyle = c[0]; ctx.lineWidth = 14; ctx.stroke();
      ctx.fillStyle = c[1]; for (let k = 1; k < B.length; k += 2) { ctx.beginPath(); ctx.arc(B[k][0] * S + 10, B[k][1] * S + 10, 3.2, 0, 7); ctx.fill(); }
      path(-2, -3); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 4; ctx.stroke();
      const [hx, hy] = B[0], [dx, dy] = DIRS[s.d], cx = hx * S + 10, cy = hy * S + 10; ctx.fillStyle = c[0]; ctx.beginPath(); ctx.arc(cx + dx * 2, cy + dy * 2, 9.5, 0, 7); ctx.fill();
      if (Math.sin(t * 6 + i) > 0.6) { ctx.strokeStyle = '#e8364f'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(cx + dx * 10, cy + dy * 10); ctx.lineTo(cx + dx * 16, cy + dy * 16); ctx.stroke(); }
      const px = -dy, py = dx; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + dx * 4 + px * 4.5, cy + dy * 4 + py * 4.5, 3.4, 0, 7); ctx.arc(cx + dx * 4 - px * 4.5, cy + dy * 4 - py * 4.5, 3.4, 0, 7); ctx.fill(); ctx.fillStyle = '#251d45'; ctx.beginPath(); ctx.arc(cx + dx * 5.5 + px * 4.5, cy + dy * 5.5 + py * 4.5, 1.8, 0, 7); ctx.arc(cx + dx * 5.5 - px * 4.5, cy + dy * 5.5 - py * 4.5, 1.8, 0, 7); ctx.fill(); });
    text(ctx, Math.max(0, Math.ceil(90 - g.t)) + 's', W / 2, H / 2 + 6, 18, 'rgba(53,45,92,.35)', 'center', 900);
    text(ctx, g.s[0] ? g.s[0].body.length + ' – ' + g.s[1].body.length : '', W / 2, H / 2 + 26, 13, 'rgba(53,45,92,.35)', 'center', 800);
  }
});
