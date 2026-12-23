// Bi Sắt – ném bi sắt bổng lên rồi lăn sát bi mục tiêu. Bên nào đang xa hơn thì ném tiếp. Mỗi ván tính điểm cho bi gần hơn mọi bi đối thủ. Ai đủ 9 điểm thắng.
import { turns, Hub, T, text, COLS, collide, friction } from './turns.js';
const W = 360, H = 600, OX = 180, OY = 548, BR = 10, JR = 5, PER = 3, GOAL = 9;
function step(g, dt) { const all = [g.jack, ...g.bs.filter((b) => !b.air && !b.out)];
  for (const b of g.bs) if (b.air) { b.t += dt / b.T; const u = Math.min(1, b.t); b.x = b.sx + (b.lx - b.sx) * u; b.y = b.sy + (b.ly - b.sy) * u; b.h = Math.sin(u * Math.PI) * b.H; if (u >= 1) { b.air = false; b.h = 0; b.vx = b.rvx; b.vy = b.rvy; g.land = b; for (const o of all) if (o !== b && Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r) { const d = Math.hypot(o.x - b.x, o.y - b.y) || 1, sp = Math.hypot(b.lvx, b.lvy) * 0.9; o.vx += (o.x - b.x) / d * sp; o.vy += (o.y - b.y) / d * sp; b.vx *= 0.15; b.vy *= 0.15; g.carreau = o; g.clk++; } } }
  for (const b of all) { b.x += b.vx * dt; b.y += b.vy * dt; friction(b, dt, 190, 1.4); if (b.x < 20 || b.x > W - 20 || b.y < 44 || b.y > H - 8) { b.out = true; b.vx = b.vy = 0; } }
  for (let a = 0; a < all.length; a++) for (let c = a + 1; c < all.length; c++) if (!all[a].out && !all[c].out && collide(all[a], all[c], 0.6)) g.clk++;
  return g.bs.some((b) => b.air) || all.some((b) => !b.out && (b.vx || b.vy)); }
function throwB(g, p, a) { const dist = 60 + a.pow * 470, lob = a.lob ?? 0.8, lx = OX + Math.cos(a.ang) * dist, ly = OY + Math.sin(a.ang) * dist; const roll = (1 - lob) * 300 + 40, ux = Math.cos(a.ang), uy = Math.sin(a.ang);
  g.bs.push({ p, x: OX, y: OY, sx: OX, sy: OY, lx, ly, t: 0, T: 0.55 + dist / 900, H: 40 + lob * 120, air: true, h: 0, vx: 0, vy: 0, rvx: ux * roll, rvy: uy * roll, lvx: ux * (200 + (1 - lob) * 300), lvy: uy * (200 + (1 - lob) * 300), r: BR, m: 1.6 }); }
function near(g) { if (g.jack.out) return null; let best = null, bd = 1e9; for (const b of g.bs) if (!b.out && !b.air) { const d = Math.hypot(b.x - g.jack.x, b.y - g.jack.y); if (d < bd) { bd = d; best = b; } } return best; }
function roundScore(g) { if (g.jack.out) return [-1, 0]; const ds = g.bs.filter((b) => !b.out).map((b) => ({ p: b.p, d: Math.hypot(b.x - g.jack.x, b.y - g.jack.y) })).sort((a, b) => a.d - b.d); if (!ds.length) return [-1, 0]; const w = ds[0].p; let n = 0; for (const d of ds) { if (d.p !== w) break; n++; } return [w, n]; }
function nextThrower(g) { const n = near(g), l = [PER - g.used[0], PER - g.used[1]]; if (!l[0] && !l[1]) return -1; if (!n) return l[g.last] ? g.last : 1 - g.last; const away = 1 - n.p; return l[away] ? away : n.p; }
function newRound(g) { g.bs = []; g.used = [0, 0]; g.jack = { x: 110 + Math.random() * 140, y: 150 + Math.random() * 140, vx: 0, vy: 0, r: JR, m: 0.4 }; }
function simThrow(g, p, a) { const s = { jack: { ...g.jack }, bs: g.bs.map((b) => ({ ...b })), clk: 0 }; throwB(s, p, a); for (let k = 0; k < 1400; k++) if (!step(s, 1 / 120)) break; return s; }
function evalS(s, p) { if (s.jack.out) return -5; const [w, n] = roundScore(s); const mine = s.bs.filter((b) => !b.out && b.p === p).map((b) => Math.hypot(b.x - s.jack.x, b.y - s.jack.y)); return (w === p ? n * 10 : -n * 10) - (mine.length ? Math.min(...mine) / 20 : 3); }
let G;
// [w20] sân bi sắt: nền sỏi nhiều sắc, vệt cào, ván gỗ viền hai bên, bóng cây đổ – vẽ sẵn một lần (trước đây 140 chấm mỗi khung)
let COURT = null;
function court() { if (COURT) return COURT; const S = 2, c = document.createElement('canvas'); c.width = W * S; c.height = H * S; const x = c.getContext('2d'); x.scale(S, S);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e2d1b2'); g.addColorStop(1, '#efe2c9'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  let sd = 21; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  x.strokeStyle = 'rgba(160,125,80,.10)'; x.lineWidth = 1; for (let y = 50; y < H; y += 7) { x.beginPath(); x.moveTo(20, y + r() * 2); for (let xx = 20; xx < W - 20; xx += 30) x.lineTo(xx, y + Math.sin(xx * 0.05 + y) * 1.2); x.stroke(); }
  const cols = ['#c9b18a', '#b89c74', '#d8c6a4', '#a88b64', '#e6d8bd', '#9b8a78'];
  for (let i = 0; i < 2400; i++) { const px = 16 + r() * (W - 32), py = 34 + r() * (H - 34), rr = 0.6 + r() * 1.8; x.fillStyle = cols[(r() * cols.length) | 0]; x.globalAlpha = 0.35 + r() * 0.5; x.beginPath(); x.ellipse(px, py, rr, rr * (0.6 + r() * 0.4), r() * 3, 0, 7); x.fill(); } x.globalAlpha = 1;
  for (const bx of [0, W - 16]) { const wg = x.createLinearGradient(bx, 0, bx + 16, 0); wg.addColorStop(0, '#9a6a3c'); wg.addColorStop(0.5, '#c08a52'); wg.addColorStop(1, '#8a5c32'); x.fillStyle = wg; x.fillRect(bx, 30, 16, H - 30); x.strokeStyle = 'rgba(70,40,15,.25)'; x.lineWidth = 1; for (let y = 60; y < H; y += 90) { x.beginPath(); x.moveTo(bx, y); x.lineTo(bx + 16, y); x.stroke(); } }
  const sh = x.createRadialGradient(W * 0.85, 120, 10, W * 0.85, 120, 160); sh.addColorStop(0, 'rgba(60,80,40,.16)'); sh.addColorStop(1, 'rgba(60,80,40,0)'); x.fillStyle = sh; x.fillRect(0, 0, W, H);
  const v = x.createRadialGradient(W / 2, H * 0.55, H * 0.25, W / 2, H * 0.55, H * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(70,45,20,.18)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  return (COURT = c); }
turns({
  wide: 1200, center: true, /* [w20] màn hình rộng: bàn giữ ở giữa, hai bên nối dài nền */
  W, H, aimMode: 'pull', pull: 150, angSpeed: 0.5,
  names: (i, mode) => (mode === 'duo' ? (i ? T('Hồng', 'Pink') : T('Tím', 'Purple')) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: () => { G = { pts: [0, 0], round: 1, last: 0, lob: [0.8, 0.8], clk: 0 }; newRound(G); return G; },
  first: (g) => g.last,
  aim0: (g, i) => { const d = Math.hypot(g.jack.x - OX, g.jack.y - OY); return { ang: Math.atan2(g.jack.y - OY, g.jack.x - OX), pow: Math.max(0.05, Math.min(1, (d - 60 - 40) / 470)), lob: g.lob[i] }; },
  clamp(a) { a.ang = Math.max(-Math.PI / 2 - 0.55, Math.min(-Math.PI / 2 + 0.55, a.ang)); },
  tapAt(x, y, g, A) { for (const [bx, v] of [[40, 0.35], [W - 40, 0.85]]) if (Math.hypot(x - bx, y - (OY - 6)) < Math.max(28, 32 / (A.pxs || 1))) { g.lob[A.cur] = v; A.setAim({ lob: v }); Hub.sound.tone(620, 0.05, 'sine', 0.05); return true; } return false; },
  key(c, g, A) { if (A.state === 'aim' && A.human() && (c === 'KeyQ' || c === 'KeyE')) { g.lob[A.cur] = c === 'KeyQ' ? 0.35 : 0.85; A.setAim({ lob: g.lob[A.cur] }); } },
  score: (g) => g.pts,
  status: (g, A) => (A.state === 'ready' ? T('Ai đủ ', 'First to ') + GOAL + T(' điểm thắng', ' points') : T('Ván ', 'Round ') + g.round + ' · ' + T('còn ', 'left ') + (PER - g.used[A.cur]) + T(' bi', ' balls')),
  fire(g, i, a) { g.clk = 0; g.carreau = null; throwB(g, i, { ...a, lob: g.lob[i] }); g.used[i]++; g.last = i; Hub.sound.tone(260, 0.12, 'sine', 0.06); },
  update(dt, g, A) { const c0 = g.clk, l0 = g.land; let mv = false; const n = Math.ceil(dt * 120); for (let k = 0; k < n; k++) mv = step(g, dt / n); if (g.land && g.land !== l0) { A.P.burst(g.land.x, g.land.y + 4, '#c9a77a', 8, 50, 0); Hub.sound.tone(110, 0.08, 'triangle', 0.08); } if (g.clk > c0) Hub.sound.tone(1500, 0.05, 'square', 0.06); return !mv; },
  settle(g, i, A) { g.land = null; const humanT = !A.cpu() || i === 0; const me = g.bs[g.bs.length - 1];
    if (humanT && g.carreau && g.carreau.p === 1 - i && !me.out && Math.hypot(me.x - g.jack.x, me.y - g.jack.y) < 40) Hub.unlock('carreau');
    if (humanT && !me.out && Math.hypot(me.x - g.jack.x, me.y - g.jack.y) < BR + JR + 2) Hub.unlock('kiss');
    const nx = nextThrower(g); if (nx >= 0 && !g.jack.out) { const n = near(g); return A.next(nx, n ? A.name(n.p) + T(' đang gần nhất', ' is closest') : '', ''); }
    const [w, n] = roundScore(g); if (w >= 0) g.pts[w] += n; const msg = w < 0 ? T('Bi mục tiêu bay mất! Ván hòa', 'Jack knocked out! No score') : A.name(w) + ' +' + n;
    if (g.pts[0] >= GOAL || g.pts[1] >= GOAL) return A.end(g.pts[0] > g.pts[1] ? 0 : 1, [g.pts.join(' – ')]);
    g.round++; const st = w >= 0 ? w : 1 - g.last; newRound(g); g.last = st; A.next(st, msg, T('Ván ', 'Round ') + g.round); },
  ai(g, i) { let best = null, bv = -1e9; const jd = Math.hypot(g.jack.x - OX, g.jack.y - OY), ja = Math.atan2(g.jack.y - OY, g.jack.x - OX); const tg = [[ja, jd]]; for (const b of g.bs) if (!b.out && b.p !== i) tg.push([Math.atan2(b.y - OY, b.x - OX), Math.hypot(b.x - OX, b.y - OY)]);
    for (const [ang0, d] of tg) for (const lob of [0.35, 0.85]) for (const da of [-0.03, 0, 0.03]) for (const dd of [-50, -30, -15, 0, 12]) { const roll = (1 - lob) * 300 + 40, travel = roll * roll / (2 * 260) * 0.9; const pow = Math.max(0.03, Math.min(1, (d + dd - travel * 0.55 - 60) / 470)); const a = { ang: ang0 + da, pow, lob }; const v = evalS(simThrow(g, i, a), i) + Math.random() * 0.1; if (v > bv) { bv = v; best = a; } }
    g.lob[i] = best.lob; return best; },
  aiErr: () => ({ ang: 0.03, pow: 0.045 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) {
    ctx.drawImage(court(), 0, 0, W, H); // [w20] sân sỏi vẽ sẵn
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(OX, OY, 22, 0, 7); ctx.stroke();
    if (!g.jack.out) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.arc(g.jack.x + 1.5, g.jack.y + 2, JR, 0, 7); ctx.fill(); ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(g.jack.x, g.jack.y, JR, 0, 7); ctx.fill(); }
    const n = near(g); if (n && A.state !== 'fly') { ctx.strokeStyle = COLS[n.p]; ctx.globalAlpha = 0.5; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(g.jack.x, g.jack.y); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    if (A.state === 'aim') { const a = A.aim, lob = g.lob[A.cur], dist = 60 + a.pow * 470, lx = OX + Math.cos(a.ang) * dist, ly = OY + Math.sin(a.ang) * dist; ctx.strokeStyle = COLS[A.cur]; ctx.globalAlpha = 0.55; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(OX, OY); ctx.quadraticCurveTo((OX + lx) / 2, (OY + ly) / 2 - (30 + lob * 90), lx, ly); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.strokeStyle = COLS[A.cur]; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(lx, ly, 12, 8, 0, 0, 7); ctx.stroke();
      ball(ctx, OX, OY, 0, A.cur); if (A.human()) for (const [bx, v, l, s] of [[40, 0.35, '〰', T('Lăn', 'Roll')], [W - 40, 0.85, '⌒', T('Bổng', 'Lob')]]) { const on = Math.abs(lob - v) < 0.01, k = Math.max(1, Math.min(1.4, 25 / (24 * (A.pxs || 1)))); ctx.save(); ctx.translate(bx, OY - 6); ctx.scale(k, k); ctx.translate(-bx, -(OY - 6)); /* [w27] nút to hơn trên màn nhỏ */ ctx.fillStyle = on ? COLS[A.cur] : 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(bx, OY - 6, 24, 0, 7); ctx.fill(); text(ctx, l, bx, OY - 2, 18, on ? '#fff' : COLS[A.cur], 'center', 900); text(ctx, s, bx, OY + 30, 10, '#655e85', 'center', 800); ctx.restore(); } }
    const bsS = g.bs.filter((b) => !b.out).sort((a, b) => a.h - b.h); for (const b of bsS) ball(ctx, b.x, b.y, b.h, b.p);
    for (const i of [0, 1]) for (let k = 0; k < PER; k++) { ctx.globalAlpha = k < PER - g.used[i] ? 1 : 0.2; ctx.fillStyle = COLS[i]; ctx.beginPath(); ctx.arc(i ? W - 18 - k * 14 : 18 + k * 14, 46, 5.5, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
  }
});
function ball(ctx, x, y, h, p) { ctx.fillStyle = 'rgba(0,0,0,' + (0.22 - Math.min(0.15, h / 900)) + ')'; ctx.beginPath(); ctx.ellipse(x + 2 + h * 0.15, y + 3 + h * 0.25, BR, BR * 0.8, 0, 0, 7); ctx.fill(); const yy = y - h, r = BR * (1 + h / 260); const gr = ctx.createRadialGradient(x - r * 0.4, yy - r * 0.4, 1, x, yy, r); gr.addColorStop(0, '#fdfdff'); gr.addColorStop(0.45, '#aeb4c8'); gr.addColorStop(1, '#6d728a'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, yy, r, 0, 7); ctx.fill(); ctx.strokeStyle = COLS[p]; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(x, yy, r * 0.62, 0, 7); ctx.stroke(); }
