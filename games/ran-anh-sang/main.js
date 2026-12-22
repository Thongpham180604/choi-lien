// Rắn Ánh Sáng – hai mô tô ánh sáng để lại vệt sáng phía sau. Rẽ để ép đối thủ đâm vào tường hoặc vào vệt sáng.
import { duel, Hub, T } from './duel.js';
import { baked, glow } from './kit.js';
// Nền dựng sẵn: lưới neon mờ dần ra rìa, vầng sáng tím ở hai đầu sân
let BG = null; const paintBG = (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1230'); g.addColorStop(0.5, '#120f2a'); g.addColorStop(1, '#151a3a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [y, col] of [[0, 'rgba(255,90,140,.22)'], [H, 'rgba(140,120,255,.24)']]) { const r = c.createRadialGradient(W / 2, y, 10, W / 2, y, 260); r.addColorStop(0, col); r.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = r; c.fillRect(0, 0, W, H); }
  c.lineWidth = 1; for (let x = 0; x <= W; x += 30) { c.strokeStyle = 'rgba(150,130,255,' + (x % 90 ? 0.07 : 0.14) + ')'; c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, H); c.stroke(); } for (let y = 0; y <= H; y += 30) { c.strokeStyle = 'rgba(150,130,255,' + (y % 90 ? 0.07 : 0.14) + ')'; c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(W, y + 0.5); c.stroke(); }
  c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2; c.strokeRect(1, 1, W - 2, H - 2); c.setLineDash([6, 8]); c.strokeStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke(); c.setLineDash([]); };
const COLS = [['#9d8cf0', 'rgba(157,140,240,', '#d8d0ff'], ['#ff7d9b', 'rgba(255,125,155,', '#ffd6e0']];
let W = 360, H = 600, CW = 36, CH = 60; const S = 10;
// [w20] sân co giãn: lưới ô theo cỡ khung (ngang rộng hơn, dọc cao hơn)
function relay() { CW = Math.floor(W / S); CH = Math.floor(H / S); BG = baked(CW * S, CH * S, paintBG); }
relay();
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function free(g, x, y) { return x >= 0 && y >= 0 && x < CW && y < CH && !g.grid[y * CW + x]; }
function room(g, x, y, lim = 120) { if (!free(g, x, y)) return 0; const seen = new Set([y * CW + x]), st = [[x, y]]; while (st.length && seen.size < lim) { const [a, b] = st.pop(); for (const [dx, dy] of DIRS) { const c = a + dx, d = b + dy, k = d * CW + c; if (free(g, c, d) && !seen.has(k)) { seen.add(k); st.push([c, d]); } } } return seen.size; }
duel({
  net: { flip: false }, // [w25] online: sân chung, chữ giữa sân dùng chung → không xoay sân cho người bên trên
  fluid: { minH: 440, maxW: 900, maxH: 820 }, layout(w, h) { W = w; H = h; relay(); },
  W, H, aiSlow: true, split: 'tb', rounds: 3,
  hint: (mode) => (mode === 'duo' ? T('Vuốt trên nửa màn của mình để rẽ · P1 W A S D · P2 mũi tên', 'Swipe on your half to turn · P1 W A S D · P2 arrows') : T('Vuốt hoặc dùng phím mũi tên để rẽ', 'Swipe or use arrow keys to turn')),
  init: () => ({ grid: new Uint8Array(CW * CH), b: [], acc: 0, sp: 14, t: 0 }),
  round(g) { g.grid.fill(0); g.b = [{ x: CW / 2 | 0, y: CH - 8, d: 0, nd: 0, trail: [] }, { x: CW / 2 | 0, y: 7, d: 2, nd: 2, trail: [] }]; g.b.forEach((b) => b.trail.push(b.x, b.y)); g.boom = null; g.acc = 0; g.sp = 14; g.t = 0; g.b.forEach((b, i) => (g.grid[b.y * CW + b.x] = i + 1)); },
  update(dt, g, ctl, api) {
    g.b.forEach((b, i) => { const c = ctl[i]; let nd = -1; if (Math.abs(c.x) > 0.5 && Math.abs(c.x) >= Math.abs(c.y)) nd = c.x > 0 ? 1 : 3; else if (Math.abs(c.y) > 0.5) nd = c.y > 0 ? 2 : 0; if (nd >= 0 && (nd + 2) % 4 !== b.d) b.nd = nd; });
    g.t += dt; g.sp = 14 + g.t * 0.4; g.acc += dt * g.sp;
    while (g.acc >= 1) { g.acc -= 1;
      const nx = g.b.map((b) => { b.d = b.nd; return [b.x + DIRS[b.d][0], b.y + DIRS[b.d][1]]; });
      const dead = g.b.map((b, i) => !free(g, nx[i][0], nx[i][1]) || (nx[0][0] === nx[1][0] && nx[0][1] === nx[1][1]));
      if (dead[0] || dead[1]) { g.b.forEach((b, i) => { if (!dead[i]) return; api.P.burst(b.x * S + 5, b.y * S + 5, COLS[i][0], 26, 180, 0); api.P.spark(b.x * S + 5, b.y * S + 5, '#fff', 14, 300); api.P.ring(b.x * S + 5, b.y * S + 5, COLS[i][0], 60, 0.5); }); api.sound.tone(90, 0.35, 'sawtooth', 0.12); Hub.vibrate && Hub.vibrate(60);
        if (dead[0] && dead[1]) return api.tie(T('Cùng đâm – hòa!', 'Both crashed – draw!')); if (g.t > 30 && !dead[0] && api.cpu()) Hub.unlock('long'); return api.point(dead[0] ? 1 : 0, T('Đâm rồi!', 'Crash!')); }
      g.b.forEach((b, i) => { const turned = b.trail.length >= 4 && (Math.sign(b.trail[b.trail.length - 2] - b.trail[b.trail.length - 4]) !== nx[i][0] - b.x || Math.sign(b.trail[b.trail.length - 1] - b.trail[b.trail.length - 3]) !== nx[i][1] - b.y); b.x = nx[i][0]; b.y = nx[i][1]; g.grid[b.y * CW + b.x] = i + 1; if (turned) b.trail.push(b.x, b.y); else if (b.trail.length >= 4) { b.trail[b.trail.length - 2] = b.x; b.trail[b.trail.length - 1] = b.y; } else b.trail.push(b.x, b.y); });
    }
  },
  ai(g, dt, L = 5) { const b = g.b[1]; let best = b.d, bv = -1; for (const d of [b.d, (b.d + 1) % 4, (b.d + 3) % 4]) { const x = b.x + DIRS[d][0], y = b.y + DIRS[d][1]; const v = room(g, x, y) + (d === b.d ? 3 : 0) + Math.random() * Math.max(0.2, 3.2 - 0.3 * L); if (v > bv) { bv = v; best = d; } } const [dx, dy] = DIRS[best]; return { x: dx, y: dy, a: false }; },
  onEnd(i, mode) { if (mode === 'duo') Hub.unlock('duo'); else if (i === 0) Hub.unlock('win'); },
  draw(ctx, g, t) {
    ctx.fillStyle = '#151a3a'; ctx.fillRect(0, 0, W, H); BG(ctx); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // vệt sáng: 3 lớp (quầng rộng mờ → lõi màu → sợi trắng) – nét liền, sắc ở mọi mật độ điểm ảnh
    g.b.forEach((b, i) => { const tr = b.trail; if (tr.length < 2) return; const path = () => { ctx.beginPath(); ctx.moveTo(tr[0] * S + 5, tr[1] * S + 5); for (let k = 2; k < tr.length; k += 2) ctx.lineTo(tr[k] * S + 5, tr[k + 1] * S + 5); };
      path(); ctx.strokeStyle = COLS[i][1] + '.18)'; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = COLS[i][1] + '.55)'; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = COLS[i][0]; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = COLS[i][2]; ctx.lineWidth = 1.3; ctx.stroke(); });
    g.b.forEach((b, i) => { const cx = b.x * S + 5, cy = b.y * S + 5, [dx, dy] = DIRS[b.d]; glow(ctx, cx, cy, 30, COLS[i][0], 0.55 + 0.15 * Math.sin(t * 12));
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2); ctx.fillStyle = '#14102a'; ctx.beginPath(); ctx.roundRect(-5, -9, 10, 18, 5); ctx.fill(); ctx.strokeStyle = COLS[i][2]; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -6, 2.6, 0, 7); ctx.fill(); ctx.fillStyle = COLS[i][0]; ctx.fillRect(-3, 2, 6, 4); ctx.restore(); });
    const sec = Math.max(0, Math.floor(g.t)); ctx.font = '800 11px "Be Vietnam Pro",system-ui'; ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.textAlign = 'left'; ctx.fillText(T('Tốc độ ', 'Speed ') + Math.round(g.sp) + ' · ' + sec + 's', 10, H / 2 - 6);
  }
});
