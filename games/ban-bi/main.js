// Bắn Bi Vòng – 13 viên bi xếp chữ thập giữa vòng tròn. Búng bi cái từ mép vòng để đẩy bi ra ngoài. Đẩy được bi mà bi cái còn trong vòng thì bắn tiếp từ chỗ đó!
import { turns, Hub, T, text, COLS, collide, friction } from './turns.js';
const W = 360, H = 560, CX = 180, CY = 300, RR = 140, MR = 7, SR = 9.5, NM = 13;
const MCOL = ['#f2c14e', '#3fb47a', '#4a8fe0', '#f19a4a', '#9fd4e8', '#c58be0'];
function setup() { const m = []; m.push([0, 0]); for (let k = 1; k <= 3; k++) { m.push([k, 0], [-k, 0], [0, k], [0, -k]); } return m.map(([a, b], j) => ({ x: CX + a * 22, y: CY + b * 22, vx: 0, vy: 0, r: MR, m: 0.7, c: MCOL[j % MCOL.length] })); }
const inRing = (b) => Math.hypot(b.x - CX, b.y - CY) < RR;
function step(g, dt) { const all = [g.sh, ...g.ms.filter((m) => !m.out)];
  for (const b of all) { if (b.out) continue; b.x += b.vx * dt; b.y += b.vy * dt; friction(b, dt, b === g.sh ? 160 : 260, 1.1); }
  for (let a = 0; a < all.length; a++) for (let c = a + 1; c < all.length; c++) if (collide(all[a], all[c], 0.9)) g.clk++;
  for (const m of g.ms) if (!m.out && !inRing(m) && !m.vx && !m.vy) { m.out = true; g.got.push(m); }
  for (const m of g.ms) if (!m.out && Math.hypot(m.x - CX, m.y - CY) > RR + 60) { m.out = true; m.vx = m.vy = 0; g.got.push(m); }
  return all.some((b) => !b.out && (b.vx || b.vy)); }
const left = (g) => g.ms.filter((m) => !m.out).length;
function edgePos(th) { return [CX + Math.cos(th) * (RR + 4), CY + Math.sin(th) * (RR + 4)]; }
function simShot(g, from, ang, pow) { const s = { sh: { x: from[0], y: from[1], vx: Math.cos(ang) * (110 + pow * 400), vy: Math.sin(ang) * (110 + pow * 400), r: SR, m: 1.5 }, ms: g.ms.map((m) => ({ ...m })), got: [], clk: 0 }; for (let k = 0; k < 900; k++) if (!step(s, 1 / 120)) break; for (const m of s.ms) if (!m.out && !inRing(m)) { m.out = true; s.got.push(m); } return { n: s.got.length, stay: inRing(s.sh), sh: s.sh }; }
let G;
// [w20] sân đất bắn bi: đất nện loang màu, sỏi, cỏ mọc ven, bóng cây – vẽ sẵn một lần (trước đây 60 chấm mỗi khung)
let YARD = null;
function yard() { if (YARD) return YARD; const S = 2, c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const x = c.getContext('2d'); x.scale(S, S);
  const g = x.createRadialGradient(W / 2, H * 0.55, 40, W / 2, H * 0.55, H * 0.8); g.addColorStop(0, '#f1e4cc'); g.addColorStop(1, '#dcc6a2'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  let sd = 33; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) { const px = r() * W, py = 30 + r() * H, rr = 20 + r() * 50, gg = x.createRadialGradient(px, py, 0, px, py, rr); gg.addColorStop(0, r() < 0.5 ? 'rgba(180,140,90,.16)' : 'rgba(255,250,235,.22)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
  for (let i = 0; i < 380; i++) { const px = r() * W, py = 30 + r() * H, rr = 0.8 + r() * 2.2; x.fillStyle = ['#bba27c', '#a88f6a', '#d9c7a6', '#8f7a62'][(r() * 4) | 0]; x.globalAlpha = 0.5 + r() * 0.4; x.beginPath(); x.ellipse(px, py, rr, rr * 0.7, r() * 3, 0, 7); x.fill(); } x.globalAlpha = 1;
  for (let i = 0; i < 70; i++) { const side = i % 2, px = side ? W - r() * 34 : r() * 34, py = 34 + r() * (H - 34); x.strokeStyle = r() < 0.5 ? 'rgba(90,150,80,.7)' : 'rgba(120,170,90,.6)'; x.lineWidth = 1.3; x.beginPath(); for (let b = -2; b <= 2; b++) { x.moveTo(px + b * 1.6, py); x.quadraticCurveTo(px + b * 2.5, py - 4, px + b * 3.2, py - 7 - r() * 4); } x.stroke(); }
  const sh = x.createRadialGradient(30, 90, 10, 30, 90, 150); sh.addColorStop(0, 'rgba(50,70,30,.18)'); sh.addColorStop(1, 'rgba(50,70,30,0)'); x.fillStyle = sh; x.fillRect(0, 0, W, H);
  return (YARD = c); }
turns({
  wide: 1200, center: true, /* [w20] màn hình rộng: bàn giữ ở giữa, hai bên nối dài nền */
  W, H, aimMode: 'pull', pull: 140, angSpeed: 0.9,
  names: (i, mode) => (mode === 'duo' ? T('Người ', 'Player ') + (i + 1) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: () => (G = { ms: setup(), sh: null, th: [Math.PI / 2, -Math.PI / 2], from: null, keep: false, got: [], pts: [0, 0], run: 0, clk: 0 }),
  aim0: (g, i) => { const f = g.keep ? [g.sh.x, g.sh.y] : edgePos(g.th[i]); let best = null, bd = 1e9; for (const m of g.ms) if (!m.out) { const d = Math.hypot(m.x - f[0], m.y - f[1]); if (d < bd) { bd = d; best = m; } } return { ang: best ? Math.atan2(best.y - f[1], best.x - f[0]) : 0, pow: 0.55 }; },
  start(g, i) { if (!g.keep) { const [x, y] = edgePos(g.th[i]); g.sh = { x, y, vx: 0, vy: 0, r: SR, m: 1.5 }; } g.keep = false; },
  tapAt(x, y, g, A) { if (g.sh && Math.hypot(g.sh.x - CX, g.sh.y - CY) >= RR) { const d = Math.hypot(x - CX, y - CY); if (d > RR - 6 && d < RR + 40 && Math.hypot(x - g.sh.x, y - g.sh.y) > 26) { g.th[A.cur] = Math.atan2(y - CY, x - CX); const [ex, ey] = edgePos(g.th[A.cur]); g.sh.x = ex; g.sh.y = ey; Hub.sound.tone(560, 0.04, 'sine', 0.05); return true; } } return false; },
  key(c, g, A) { if (A.state === 'aim' && A.human() && (c === 'KeyQ' || c === 'KeyE') && Math.hypot(g.sh.x - CX, g.sh.y - CY) >= RR) { g.th[A.cur] += c === 'KeyQ' ? -0.12 : 0.12; const [ex, ey] = edgePos(g.th[A.cur]); g.sh.x = ex; g.sh.y = ey; } },
  score: (g) => g.pts,
  status: (g, A) => (A.state === 'ready' ? T('Ai đẩy được nhiều bi hơn thắng (7/13)', 'Most marbles wins (7 of 13)') : T('Còn ', 'Left: ') + left(g) + T(' bi', ' marbles')),
  fire(g, i, a) { g.got = []; g.clk = 0; const sp = 110 + a.pow * 400; g.sh.vx = Math.cos(a.ang) * sp; g.sh.vy = Math.sin(a.ang) * sp; Hub.sound.tone(800, 0.04, 'triangle', 0.08); },
  update(dt, g, A) { const c0 = g.clk, n0 = g.got.length; let mv = false; const n = Math.ceil(dt * 120); for (let k = 0; k < n; k++) mv = step(g, dt / n); if (g.clk > c0) { Hub.sound.tone(1300 + Math.random() * 300, 0.03, 'sine', 0.06); Hub.vibrate && Hub.vibrate(8); } for (const m of g.got.slice(n0)) { A.P.burst(m.x, m.y, m.c, 12, 110, 0); A.P.ring(m.x, m.y, m.c, 26); A.P.text(m.x, m.y - 14, '+1', m.c, 16); Hub.sound.tone(700, 0.08, 'triangle', 0.08); } return !mv; },
  settle(g, i, A) { for (const m of g.ms) if (!m.out && !inRing(m)) { m.out = true; g.got.push(m); } const n = g.got.length; g.pts[i] += n; const humanT = !A.cpu() || i === 0;
    if (g.pts[i] >= 7) return A.end(i, [g.pts.join(' – ')]); if (!left(g)) return A.end(g.pts[0] > g.pts[1] ? 0 : g.pts[1] > g.pts[0] ? 1 : -1, [g.pts.join(' – ')]);
    if (n && humanT) { if (n >= 2) Hub.unlock('double'); }
    if (n && inRing(g.sh)) { g.keep = true; g.run += n; if (humanT && g.run >= 4) Hub.unlock('streak'); return A.next(i, '+' + n + T(' bi', ' marbles'), T('Bi cái còn trong vòng – bắn tiếp!', 'Shooter stayed in – go again!')); }
    g.run = 0; A.next(1 - i, n ? '+' + n : T('Hụt rồi', 'No marble out'), n ? T('Bi cái ra khỏi vòng – đổi lượt', 'Shooter left the ring – switch') : ''); },
  ai(g, i) { let best = null, bv = -1e9; const opts = [];
    const fromList = g.keep || (g.sh && inRing(g.sh)) ? [[g.sh.x, g.sh.y, null]] : Array.from({ length: 16 }, (_, k) => { const th = k * Math.PI / 8; const [x, y] = edgePos(th); return [x, y, th]; });
    for (const [fx, fy, th] of fromList) for (const m of g.ms) if (!m.out) { const base = Math.atan2(m.y - fy, m.x - fx); for (const off of [-0.05, 0, 0.05]) for (const pow of [0.45, 0.65, 0.85]) opts.push([fx, fy, th, base + off, pow]); }
    opts.sort(() => Math.random() - 0.5); for (const [fx, fy, th, ang, pow] of opts.slice(0, 260)) { const r = simShot(g, [fx, fy], ang, pow); const v = r.n * 10 + (r.n && r.stay ? 6 : 0) - (r.stay ? 0 : 1); if (v > bv) { bv = v; best = { ang, pow, th }; } }
    if (best.th != null) { g.th[i] = best.th; const [x, y] = edgePos(best.th); g.sh.x = x; g.sh.y = y; } return { ang: best.ang, pow: best.pow }; },
  aiErr: () => ({ ang: 0.05, pow: 0.07 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) {
    ctx.drawImage(yard(), 0, 0, W, H); // [w20] sân đất vẽ sẵn
    ctx.fillStyle = '#e6d5ba'; ctx.beginPath(); ctx.arc(CX, CY, RR, 0, 7); ctx.fill(); ctx.strokeStyle = '#b28a5a'; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); ctx.beginPath(); ctx.arc(CX, CY, RR, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(178,138,90,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(CX - 76, CY); ctx.lineTo(CX + 76, CY); ctx.moveTo(CX, CY - 76); ctx.lineTo(CX, CY + 76); ctx.stroke();
    for (const m of g.ms) if (!m.out) marble(ctx, m.x, m.y, MR, m.c);
    if (A.state === 'aim' && g.sh) { const a = A.aim, dx = Math.cos(a.ang), dy = Math.sin(a.ang); ctx.strokeStyle = COLS[A.cur]; ctx.globalAlpha = 0.55; ctx.setLineDash([4, 5]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g.sh.x, g.sh.y); ctx.lineTo(g.sh.x + dx * (30 + a.pow * 110), g.sh.y + dy * (30 + a.pow * 110)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      const hx = g.sh.x - dx * (18 + a.pow * 20), hy = g.sh.y - dy * (18 + a.pow * 20); ctx.fillStyle = '#f2d2b0'; ctx.beginPath(); ctx.ellipse(hx, hy, 11, 8, a.ang, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(160,110,70,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      { const bx = g.sh.x - 34, by = g.sh.y + 18, bw = 68; ctx.fillStyle = 'rgba(53,45,92,.18)'; ctx.beginPath(); ctx.roundRect(bx, by, bw, 7, 3.5); ctx.fill(); ctx.fillStyle = a.pow > 0.8 ? '#e8536f' : a.pow > 0.5 ? '#f29c3c' : '#3fb47a'; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(7, bw * a.pow), 7, 3.5); ctx.fill(); }
      if (A.human() && Math.hypot(g.sh.x - CX, g.sh.y - CY) >= RR) text(ctx, T('Chạm mép vòng để đổi chỗ bắn (Q/E)', 'Tap the ring edge to move (Q/E)'), W / 2, 58, 11, '#655e85', 'center', 800); }
    if (g.sh && (g.sh.vx || g.sh.vy)) { const v = Math.hypot(g.sh.vx, g.sh.vy); ctx.strokeStyle = COLS[A.cur]; ctx.globalAlpha = Math.min(0.35, v / 900); ctx.lineCap = 'round'; ctx.lineWidth = SR * 1.6; ctx.beginPath(); ctx.moveTo(g.sh.x, g.sh.y); ctx.lineTo(g.sh.x - g.sh.vx * 0.06, g.sh.y - g.sh.vy * 0.06); ctx.stroke(); ctx.globalAlpha = 1; }
    if (g.sh) marble(ctx, g.sh.x, g.sh.y, SR, COLS[A.cur], true);
    for (const i of [0, 1]) for (let k = 0; k < g.pts[i]; k++) marble(ctx, i ? W - 16 - (k % 7) * 15 : 16 + (k % 7) * 15, H - 40 + ((k / 7) | 0) * 15, 5.5, COLS[i]);
  }
});
function marble(ctx, x, y, r, c, big) {
  ctx.fillStyle = 'rgba(53,45,92,.22)'; ctx.beginPath(); ctx.ellipse(x + 1.5, y + r * 0.45, r * 1.02, r * 0.7, 0, 0, 7); ctx.fill();
  const gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, c); gr.addColorStop(1, shade(c)); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  // xoắn màu bên trong viên bi thuỷ tinh
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * 0.92, 0, 7); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = r * 0.22; ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.2); ctx.quadraticCurveTo(x, y - r * 0.5, x + r, y + r * 0.35); ctx.stroke(); ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.22, r * 0.14, -0.6, 0, 7); ctx.fill();
  if (big) { ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, 7); ctx.stroke(); }
}
const SH = {}; function shade(c) { if (SH[c]) return SH[c]; const n = parseInt(c.slice(1), 16), f = (v) => Math.round(v * 0.62); return (SH[c] = 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'); }
