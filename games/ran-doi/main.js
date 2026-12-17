// Rắn Đôi – hai chú rắn cùng săn táo trên một sân. Ăn táo dài ra; đâm vào tường, thân mình hoặc thân đối thủ là thua hiệp.
import { duel, Hub, T, text } from './duel.js';
const W = 360, H = 600, S = 20, CW = W / S, CH = H / S, DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (x, y) => y * CW + x;
function occupied(g) { const o = new Set(); for (const s of g.s) for (const [x, y] of s.body) o.add(key(x, y)); return o; }
function placeApple(g) { const o = occupied(g); for (let k = 0; k < 200; k++) { const x = 1 + Math.floor(Math.random() * (CW - 2)), y = 2 + Math.floor(Math.random() * (CH - 4)); if (!o.has(key(x, y)) && !g.apples.some((a) => a[0] === x && a[1] === y)) return [x, y]; } return [1, 1]; }
duel({
  W, H, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Vuốt trên nửa màn của mình để rẽ · P1 W A S D · P2 mũi tên', 'Swipe on your half to turn · P1 WASD · P2 arrows') : T('Vuốt hoặc dùng phím mũi tên để rẽ, dài hơn đối thủ khi hết giờ cũng thắng', 'Swipe or use arrows; longer snake at time-up also wins')),
  init: () => ({ s: [], apples: [], acc: 0, t: 0 }),
  round(g) { g.s = [{ body: [[CW / 2, CH - 4], [CW / 2, CH - 3], [CW / 2, CH - 2]], d: 0, nd: 0, grow: 0 }, { body: [[CW / 2 - 1, 3], [CW / 2 - 1, 2], [CW / 2 - 1, 1]], d: 2, nd: 2, grow: 0 }]; g.apples = []; for (let k = 0; k < 3; k++) g.apples.push(placeApple(g)); g.acc = 0; g.t = 0; },
  update(dt, g, ctl, api) {
    g.s.forEach((s, i) => { const c = ctl[i]; let nd = -1; if (Math.abs(c.x) > 0.5 && Math.abs(c.x) >= Math.abs(c.y)) nd = c.x > 0 ? 1 : 3; else if (Math.abs(c.y) > 0.5) nd = c.y > 0 ? 2 : 0; if (nd >= 0 && (nd + 2) % 4 !== s.d) s.nd = nd; });
    g.t += dt; if (g.t >= 90) { const a = g.s[0].body.length, b = g.s[1].body.length; return a === b ? api.tie(T('Hết giờ – bằng nhau!', 'Time – equal length!')) : api.point(a > b ? 0 : 1, T('Hết giờ', 'Time')); }
    g.acc += dt; const step = Math.max(0.075, 0.14 - g.t * 0.0008);
    while (g.acc >= step) { g.acc -= step;
      const heads = g.s.map((s) => { s.d = s.nd; const [hx, hy] = s.body[0]; return [hx + DIRS[s.d][0], hy + DIRS[s.d][1]]; });
      g.s.forEach((s, i) => { const h = heads[i], ai = g.apples.findIndex((a) => a[0] === h[0] && a[1] === h[1]); if (ai >= 0) { s.grow += 2; g.apples[ai] = placeApple(g); api.sound.tone(i ? 560 : 700, 0.05, 'triangle', 0.1); api.P.burst(h[0] * S + 10, h[1] * S + 10, '#e8536f', 8, 80, 0); if (i === 0 && s.body.length >= 20 && api.cpu()) Hub.unlock('long'); } });
      g.s.forEach((s) => { s.body.unshift(heads[g.s.indexOf(s)]); if (s.grow > 0) s.grow--; else s.body.pop(); });
      const occ = new Map(); g.s.forEach((s, i) => s.body.forEach(([x, y], k) => { const kk = key(x, y); occ.set(kk, (occ.get(kk) || 0) + 1); }));
      const dead = g.s.map((s) => { const [x, y] = s.body[0]; return x < 0 || y < 0 || x >= CW || y >= CH || occ.get(key(x, y)) > 1; });
      if (dead[0] || dead[1]) { g.s.forEach((s, i) => dead[i] && api.P.burst(s.body[0][0] * S + 10, s.body[0][1] * S + 10, i ? '#e8536f' : '#7b68c8', 20, 150, 0)); if (dead[0] && dead[1]) return api.tie(); return api.point(dead[0] ? 1 : 0, T('Đâm rồi!', 'Crash!')); }
    }
  },
  ai(g) { const me = g.s[1], [hx, hy] = me.body[0], occ = occupied(g); const target = g.apples.reduce((b, a) => (Math.abs(a[0] - hx) + Math.abs(a[1] - hy) < Math.abs(b[0] - hx) + Math.abs(b[1] - hy) ? a : b), g.apples[0]);
    let best = me.d, bv = -1e9; for (const d of [me.d, (me.d + 1) % 4, (me.d + 3) % 4]) { const x = hx + DIRS[d][0], y = hy + DIRS[d][1]; if (x < 0 || y < 0 || x >= CW || y >= CH || occ.has(key(x, y))) continue; let free = 0; for (const [dx, dy] of DIRS) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < CW && b < CH && !occ.has(key(a, b))) free++; } const v = -(Math.abs(target[0] - x) + Math.abs(target[1] - y)) + free * 2 + Math.random(); if (v > bv) { bv = v; best = d; } }
    return { x: DIRS[best][0], y: DIRS[best][1], a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#e9f6e4'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#dff0d8'; for (let y = 0; y < CH; y++) for (let x = (y % 2); x < CW; x += 2) ctx.fillRect(x * S, y * S, S, S);
    for (const [x, y] of g.apples) { ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x * S + 10, y * S + 11, 8, 0, 7); ctx.fill(); ctx.fillStyle = '#3fb47a'; ctx.fillRect(x * S + 9, y * S + 1, 3, 5); }
    g.s.forEach((s, i) => { const c = i ? ['#e8536f', '#f39ab0'] : ['#6c58bf', '#a99be0']; s.body.forEach(([x, y], k) => { ctx.fillStyle = k % 2 ? c[1] : c[0]; ctx.beginPath(); ctx.roundRect(x * S + 1, y * S + 1, S - 2, S - 2, k ? 5 : 8); ctx.fill(); });
      const [hx, hy] = s.body[0]; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx * S + 6, hy * S + 7, 3.2, 0, 7); ctx.arc(hx * S + 14, hy * S + 7, 3.2, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(hx * S + 6 + DIRS[s.d][0], hy * S + 7 + DIRS[s.d][1], 1.6, 0, 7); ctx.arc(hx * S + 14 + DIRS[s.d][0], hy * S + 7 + DIRS[s.d][1], 1.6, 0, 7); ctx.fill(); });
    text(ctx, Math.max(0, Math.ceil(90 - g.t)) + 's', W / 2, H / 2 + 6, 18, 'rgba(53,45,92,.35)', 'center', 900);
    text(ctx, g.s[0] ? g.s[0].body.length + ' – ' + g.s[1].body.length : '', W / 2, H / 2 + 26, 13, 'rgba(53,45,92,.35)', 'center', 800);
  }
});
