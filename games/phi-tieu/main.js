// Phi Tiêu 301 – hai người thay phiên ném 3 phi tiêu mỗi lượt, trừ dần từ 301. Về đúng 0 trước là thắng, trừ lố thì lượt đó bị huỷ.
import { turns, Hub, T, text, COLS } from './turns.js';
import { baked, vignette } from './kit.js';
const W = 360, H = 560, CX = 180, CY = 268, R = 136;
const ORD = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const RB = 6, RO = 13, T1 = 78, T2 = 86, D1 = 128, D2 = 136;
function scoreAt(x, y) { const dx = x - CX, dy = y - CY, r = Math.hypot(dx, dy); if (r > D2) return [0, 'miss']; if (r <= RB) return [50, 'bull']; if (r <= RO) return [25, 'obull'];
  let a = Math.atan2(dy, dx) * 180 / Math.PI + 90 + 9; a = ((a % 360) + 360) % 360; const v = ORD[Math.floor(a / 18)];
  if (r >= T1 && r <= T2) return [v * 3, 'T' + v]; if (r >= D1) return [v * 2, 'D' + v]; return [v, 'S' + v]; }
function spot(v, ring) { if (v === 50) return [CX, CY]; if (v === 25) return [CX, CY - (RB + RO) / 2]; const k = ORD.indexOf(v), a = (-90 + k * 18) * Math.PI / 180, r = ring === 'T' ? (T1 + T2) / 2 : ring === 'D' ? (D1 + D2) / 2 : (T2 + D1) / 2; return [CX + Math.cos(a) * r, CY + Math.sin(a) * r]; }
function aiTarget(rem) {
  if (rem > 60) return spot(rem - 60 >= 2 || rem === 61 ? 20 : 19, 'T');
  if (rem <= 20) return spot(rem, 'S'); if (rem === 25 || rem === 50) return spot(rem);
  if (rem % 3 === 0 && rem <= 60 && rem / 3 <= 20) return spot(rem / 3, 'T'); if (rem % 2 === 0 && rem <= 40) return spot(rem / 2, 'D');
  return spot(Math.min(20, rem - 20 > 0 ? 20 : rem), rem - 20 > 20 ? 'T' : 'S');
}
const sway = (t, i) => [Math.sin(t * 2.3 + i) * 5 + Math.sin(t * 5.1) * 2.2, Math.cos(t * 1.9 + i * 2) * 5 + Math.sin(t * 4.3) * 2];
let G;
// Tường gỗ + bia phi tiêu dựng sẵn một lần ở đúng độ phân giải: vân sợi bia, dây thép phân ô, số trên vành, bóng đổ
const BOARD = baked(W, H, (ctx) => {
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#3a2c4e'); bg.addColorStop(1, '#2a2038'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 40) { ctx.fillStyle = (x / 40) % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; ctx.fillRect(x, 0, 40, H); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, 0, 1.2, H); }
  const sp = ctx.createRadialGradient(CX, CY - 40, 20, CX, CY, 300); sp.addColorStop(0, 'rgba(255,230,180,.28)'); sp.addColorStop(1, 'rgba(255,230,180,0)'); ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(CX + 6, CY + 12, R + 24, 0, 7); ctx.fill();
  const rim = ctx.createLinearGradient(0, CY - R - 24, 0, CY + R + 24); rim.addColorStop(0, '#4a4170'); rim.addColorStop(1, '#221c3c'); ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(CX, CY, R + 22, 0, 7); ctx.fill();
  ctx.fillStyle = '#1b1630'; ctx.beginPath(); ctx.arc(CX, CY, R + 16, 0, 7); ctx.fill();
  for (let k = 0; k < 20; k++) { const a0 = (-99 + k * 18) * Math.PI / 180, a1 = a0 + Math.PI / 10, dark = k % 2 === 0;
    const ring = (r0, r1, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(CX, CY, r1, a0, a1); ctx.arc(CX, CY, r0, a1, a0, true); ctx.closePath(); ctx.fill(); };
    ring(RO, T1, dark ? '#2e2a3a' : '#f3e4c4'); ring(T1, T2, dark ? '#d8414f' : '#2f9a5e'); ring(T2, D1, dark ? '#2e2a3a' : '#f3e4c4'); ring(D1, D2, dark ? '#d8414f' : '#2f9a5e');
    const am = a0 + Math.PI / 20; text(ctx, String(ORD[k]), CX + Math.cos(am) * (R + 9), CY + Math.sin(am) * (R + 9) + 4, 11, '#f4efff', 'center', 900); }
  ctx.fillStyle = '#2f9a5e'; ctx.beginPath(); ctx.arc(CX, CY, RO, 0, 7); ctx.fill(); ctx.fillStyle = '#d8414f'; ctx.beginPath(); ctx.arc(CX, CY, RB, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, D2, 0, 7); ctx.clip(); ctx.globalAlpha = 0.09; ctx.strokeStyle = '#000'; ctx.lineWidth = 0.7; for (let i = 0; i < 900; i++) { const a = i * 2.39996, r = Math.sqrt(i / 900) * D2, x = CX + Math.cos(a) * r, y = CY + Math.sin(a) * r; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a * 7) * 2.5, y + Math.sin(a * 7) * 2.5); ctx.stroke(); } ctx.restore();
  ctx.strokeStyle = 'rgba(220,225,235,.85)'; ctx.lineWidth = 0.9; for (const r of [RB, RO, T1, T2, D1, D2]) { ctx.beginPath(); ctx.arc(CX, CY, r, 0, 7); ctx.stroke(); }
  ctx.beginPath(); for (let k = 0; k < 20; k++) { const a = (-99 + k * 18) * Math.PI / 180; ctx.moveTo(CX + Math.cos(a) * RO, CY + Math.sin(a) * RO); ctx.lineTo(CX + Math.cos(a) * D2, CY + Math.sin(a) * D2); } ctx.stroke();
  const gl = ctx.createRadialGradient(CX - R * 0.4, CY - R * 0.5, 10, CX, CY, R + 20); gl.addColorStop(0, 'rgba(255,255,255,.12)'); gl.addColorStop(0.6, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,0,0,.18)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(CX, CY, R + 16, 0, 7); ctx.fill();
  vignette(ctx, W, H, 0.4); });
// Phi tiêu: mũi thép, thân trụ có khía, cán, đuôi cánh màu người chơi
function dart(ctx, x, y, col, s = 1, stuck = true) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  if (stuck) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(16, 26); ctx.lineTo(24, 28); ctx.lineTo(19, 34); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = '#c9ccd8'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(3.5, 5.5); ctx.stroke();
  ctx.strokeStyle = '#8a8fa3'; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(3.5, 5.5); ctx.lineTo(8, 12.5); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(3, 6.3); ctx.lineTo(7, 12.6); ctx.stroke();
  ctx.strokeStyle = '#2b2440'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(8, 12.5); ctx.lineTo(12, 18.5); ctx.stroke();
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(11, 17); ctx.lineTo(20, 18); ctx.lineTo(15.5, 26); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(11, 17); ctx.lineTo(16, 18.3); ctx.lineTo(13.2, 22); ctx.closePath(); ctx.fill();
  ctx.restore(); }
const api = turns({
  wide: 1200, center: true, /* [w20] màn hình rộng: bàn giữ ở giữa, hai bên nối dài nền */
  W, H, aimMode: 'point', touchLift: 60,
  names: (i, mode) => (mode === 'duo' ? T('Người ', 'Player ') + (i + 1) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: () => (G = { rem: [301, 301], left: 0, start: 0, darts: [], fly: null, t: 0, turnPts: 0, last: '', best: [0, 0] }),
  aim0: (g) => ({ x: CX, y: CY - 70 }),
  clamp(a) { a.x = Math.max(10, Math.min(W - 10, a.x)); a.y = Math.max(40, Math.min(H - 20, a.y)); },
  start(g, i) { if (!g.left) { g.left = 3; g.start = g.rem[i]; g.darts = []; g.turnPts = 0; } },
  score: (g) => g.rem,
  status: (g, a) => (a.state === 'ready' ? T('301 · về đúng 0', '301 · hit exactly 0') : T('Phi ', 'Dart ') + (3 - g.left + (a.state === 'aim' ? 1 : 0)) + '/3 · +' + g.turnPts),
  fire(g, i, a) { const [sx, sy] = sway(g.t, i); g.fly = { x0: W / 2 + (i ? 60 : -60), y0: H + 20, x: a.x + sx, y: a.y + sy, t: 0 }; Hub.sound.tone(700, 0.05, 'triangle', 0.06); },
  update(dt, g) { g.fly.t += dt / 0.32; return g.fly.t >= 1; },
  settle(g, i, A) {
    const f = g.fly; g.fly = null; let [pts, tag] = scoreAt(f.x, f.y); g.darts.push({ x: f.x, y: f.y, i }); g.left--; g.last = tag;
    A.P.burst(f.x, f.y, pts ? COLS[i] : '#9a93b8', pts >= 50 ? 22 : 8, 90, 0); if (pts) { A.P.ring(f.x, f.y, pts >= 40 ? '#f2c14e' : 'rgba(255,255,255,.9)', pts >= 40 ? 34 : 18, 0.35); A.P.text(f.x, f.y - 26, (tag[0] === 'T' ? '×3 ' : tag[0] === 'D' ? '×2 ' : '') + pts, pts >= 50 ? '#ffd76a' : '#fff', pts >= 40 ? 18 : 14); if (pts >= 40) A.P.spark(f.x, f.y, '#fff3c0', 10, 220); } Hub.sound.tone(pts ? 300 + Math.min(pts, 60) * 8 : 160, 0.08, 'square', 0.05);
    if (tag === 'bull' && (!A.cpu() || i === 0)) Hub.unlock('bull');
    const nr = g.rem[i] - pts;
    if (nr < 0) { g.rem[i] = g.start; g.left = 0; return A.next(1 - i, T('Lố điểm!', 'Bust!'), T('Lượt này bị huỷ', 'This turn doesn\'t count')); }
    g.rem[i] = nr; g.turnPts += pts; if (g.turnPts > g.best[i]) g.best[i] = g.turnPts;
    if ((!A.cpu() || i === 0) && g.turnPts >= 100) Hub.unlock('ton'); if ((!A.cpu() || i === 0) && g.turnPts >= 180) Hub.unlock('max');
    if (nr === 0) return A.end(i, [T('Lượt kết thúc: ', 'Checkout turn: ') + g.turnPts]);
    if (g.left > 0) return A.next(i, tag === 'miss' ? T('Trượt!', 'Miss!') : '', '');
    A.next(1 - i, '+' + g.turnPts, T('Còn ', 'Left: ') + nr);
  },
  ai(g, i) { const [x, y] = aiTarget(g.rem[i]); const [sx, sy] = sway(g.t + 0.95, i); return { x: x - sx, y: y - sy }; },
  aiErr: () => ({ x: 20, y: 20 }),
  idle(dt, g) { g.t += dt; },
  aimTick(dt, g) { g.t += dt; },
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) {
    BOARD(ctx);
    for (const d of g.darts) dart(ctx, d.x, d.y, COLS[d.i]);
    if (g.fly) { const f = g.fly, u = f.t, x = f.x0 + (f.x - f.x0) * u, y = f.y0 + (f.y - f.y0) * u - Math.sin(u * Math.PI) * 60, s = 1.8 - u * 0.8; dart(ctx, x, y, COLS[A.cur], s, false); }
    if (A.state === 'aim') { const a = A.aim, [sx, sy] = sway(g.t, A.cur), x = a.x + sx, y = a.y + sy; ctx.strokeStyle = COLS[A.cur]; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.moveTo(x - 15, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 15, y); ctx.moveTo(x, y - 15); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 15); ctx.stroke(); const [p, tag] = scoreAt(x, y); text(ctx, tag === 'miss' ? '–' : tag.replace('S', '').replace('T', '×3 ').replace('D', '×2 ').replace('obull', '25').replace('bull', '50 ★'), x, y - 22, 12, COLS[A.cur], 'center', 900); }
    for (const i of [0, 1]) { const x = i ? W - 14 : 14; text(ctx, T('Kỷ lục lượt: ', 'Best turn: ') + g.best[i], x, H - 30, 11, i ? '#ffb3c2' : '#c9bdf5', i ? 'right' : 'left', 800); }
  }
});
