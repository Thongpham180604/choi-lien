// Rắn Ánh Sáng – hai mô tô ánh sáng để lại vệt sáng phía sau. Rẽ để ép đối thủ đâm vào tường hoặc vào vệt sáng.
import { duel, Hub, T } from './duel.js';
const W = 360, H = 600, S = 10, CW = W / S, CH = H / S;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function free(g, x, y) { return x >= 0 && y >= 0 && x < CW && y < CH && !g.grid[y * CW + x]; }
function room(g, x, y, lim = 120) { if (!free(g, x, y)) return 0; const seen = new Set([y * CW + x]), st = [[x, y]]; while (st.length && seen.size < lim) { const [a, b] = st.pop(); for (const [dx, dy] of DIRS) { const c = a + dx, d = b + dy, k = d * CW + c; if (free(g, c, d) && !seen.has(k)) { seen.add(k); st.push([c, d]); } } } return seen.size; }
duel({
  W, H, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Vuốt trên nửa màn của mình để rẽ · P1 W A S D · P2 mũi tên', 'Swipe on your half to turn · P1 W A S D · P2 arrows') : T('Vuốt hoặc dùng phím mũi tên để rẽ', 'Swipe or use arrow keys to turn')),
  init: () => ({ grid: new Uint8Array(CW * CH), b: [], acc: 0, sp: 14, t: 0 }),
  round(g) { g.grid.fill(0); g.b = [{ x: CW / 2 | 0, y: CH - 8, d: 0, nd: 0, trail: [] }, { x: CW / 2 | 0, y: 7, d: 2, nd: 2, trail: [] }]; g.acc = 0; g.sp = 14; g.t = 0; g.b.forEach((b, i) => (g.grid[b.y * CW + b.x] = i + 1)); },
  update(dt, g, ctl, api) {
    g.b.forEach((b, i) => { const c = ctl[i]; let nd = -1; if (Math.abs(c.x) > 0.5 && Math.abs(c.x) >= Math.abs(c.y)) nd = c.x > 0 ? 1 : 3; else if (Math.abs(c.y) > 0.5) nd = c.y > 0 ? 2 : 0; if (nd >= 0 && (nd + 2) % 4 !== b.d) b.nd = nd; });
    g.t += dt; g.sp = 14 + g.t * 0.4; g.acc += dt * g.sp;
    while (g.acc >= 1) { g.acc -= 1;
      const nx = g.b.map((b) => { b.d = b.nd; return [b.x + DIRS[b.d][0], b.y + DIRS[b.d][1]]; });
      const dead = g.b.map((b, i) => !free(g, nx[i][0], nx[i][1]) || (nx[0][0] === nx[1][0] && nx[0][1] === nx[1][1]));
      if (dead[0] || dead[1]) { g.b.forEach((b, i) => dead[i] && api.P.burst(b.x * S + 5, b.y * S + 5, i ? '#e8536f' : '#7b68c8', 26, 180, 0)); Hub.vibrate && Hub.vibrate(60);
        if (dead[0] && dead[1]) return api.tie(T('Cùng đâm – hòa!', 'Both crashed – draw!')); if (g.t > 30 && !dead[0] && api.cpu()) Hub.unlock('long'); return api.point(dead[0] ? 1 : 0, T('Đâm rồi!', 'Crash!')); }
      g.b.forEach((b, i) => { b.x = nx[i][0]; b.y = nx[i][1]; g.grid[b.y * CW + b.x] = i + 1; });
    }
  },
  ai(g) { const b = g.b[1]; let best = b.d, bv = -1; for (const d of [b.d, (b.d + 1) % 4, (b.d + 3) % 4]) { const x = b.x + DIRS[d][0], y = b.y + DIRS[d][1]; const v = room(g, x, y) + (d === b.d ? 3 : 0) + Math.random() * 2; if (v > bv) { bv = v; best = d; } } const [dx, dy] = DIRS[best]; return { x: dx, y: dy, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#1d1838'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(160,140,255,.08)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x <= W; x += 30) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y <= H; y += 30) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    for (let k = 0; k < CW * CH; k++) { const v = g.grid[k]; if (!v) continue; ctx.fillStyle = v === 1 ? '#9d8cf0' : '#ff7d9b'; ctx.fillRect((k % CW) * S + 1, ((k / CW) | 0) * S + 1, S - 2, S - 2); }
    g.b.forEach((b, i) => { ctx.shadowColor = i ? '#ff7d9b' : '#9d8cf0'; ctx.shadowBlur = 14; ctx.fillStyle = '#fff'; ctx.fillRect(b.x * S - 1, b.y * S - 1, S + 2, S + 2); ctx.shadowBlur = 0; });
  }
});
