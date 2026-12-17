// Ném Túi Đậu – ném túi lên tấm ván nghiêng: rơi vào lỗ 3 điểm, nằm trên ván 1 điểm. Mỗi lượt 4 túi, điểm hai bên trừ nhau. Ai đủ 15 điểm thắng. Coi chừng gió!
import { turns, Hub, T, text, COLS, collide } from './turns.js';
const W = 360, H = 600, OX = 180, OY = 552, BX0 = 128, BX1 = 232, BY0 = 86, BY1 = 262, HX = 180, HY = 122, HR = 15, BAG = 9.5, PER = 4, GOAL = 15;
const onBoard = (b) => b.x > BX0 && b.x < BX1 && b.y > BY0 && b.y < BY1;
function step(g, dt) {
  for (const b of g.bags) if (b.air) { b.t += dt / b.T; const u = Math.min(1, b.t); b.x = b.sx + (b.lx - b.sx) * u + g.wind * u * u * b.T; b.y = b.sy + (b.ly - b.sy) * u; b.h = Math.sin(u * Math.PI) * b.H; b.rot += dt * b.sp; if (u >= 1) { b.air = false; b.h = 0; b.ob = onBoard(b); b.vx = b.ob ? b.ux * 150 : 0; b.vy = b.ob ? b.uy * 150 : 0; g.thud = b; } }
  const gr = g.bags.filter((b) => !b.air && !b.hole && !b.out);
  for (const b of gr) { if (!b.vx && !b.vy) continue; const ob = onBoard(b), v = Math.hypot(b.vx, b.vy), nv = Math.max(0, v - (ob ? 320 : 1400) * dt); b.vx *= nv / v; b.vy *= nv / v; if (nv < 3) b.vx = b.vy = 0; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += dt * nv * 0.02;
    if (ob && Math.hypot(b.x - HX, b.y - HY) < HR - 2) { b.hole = true; b.vx = b.vy = 0; g.drop = b; }
    if (b.ob && !onBoard(b)) { b.ob = false; b.y += b.vy * 0.03; } }
  for (let a = 0; a < gr.length; a++) for (let c = a + 1; c < gr.length; c++) if (collide(gr[a], gr[c], 0.3)) g.clk++;
  for (const b of gr) b.ob = onBoard(b);
  return g.bags.some((b) => b.air) || gr.some((b) => b.vx || b.vy); }
function throwBag(g, p, a) { const dist = 120 + a.pow * 420, ux = Math.cos(a.ang), uy = Math.sin(a.ang); g.bags.push({ p, x: OX, y: OY, sx: OX, sy: OY, lx: OX + ux * dist, ly: OY + uy * dist, ux, uy, t: 0, T: 0.7, H: 140, air: true, h: 0, vx: 0, vy: 0, r: BAG, m: 1, rot: 0, sp: 6 + Math.random() * 4 }); }
const pts = (g, p) => g.bags.filter((b) => b.p === p && !b.air).reduce((s, b) => s + (b.hole ? 3 : b.ob ? 1 : 0), 0);
function simThrow(g, p, a) { const s = { bags: g.bags.map((b) => ({ ...b })), wind: g.wind, clk: 0 }; throwBag(s, p, a); for (let k = 0; k < 900; k++) if (!step(s, 1 / 120)) break; return s; }
let G;
const newWind = (g, A) => { const base = A && A.cpu() ? 6 + A.lv * 3 : 22; g.wind = (Math.random() * 2 - 1) * base; };
turns({
  W, H, aimMode: 'pull', pull: 150, angSpeed: 0.35,
  names: (i, mode) => (mode === 'duo' ? (i ? T('Hồng', 'Pink') : T('Tím', 'Purple')) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: (mode, A) => { G = { bags: [], used: [0, 0], pts: [0, 0], inning: 1, first: 0, wind: 0, clk: 0, holes: [0, 0] }; newWind(G, A); return G; },
  first: (g) => g.first,
  aim0: () => ({ ang: -Math.PI / 2, pow: 0.86 }),
  clamp(a) { a.ang = Math.max(-Math.PI / 2 - 0.3, Math.min(-Math.PI / 2 + 0.3, a.ang)); },
  score: (g) => g.pts,
  status: (g, A) => (A.state === 'ready' ? T('Lỗ 3 · ván 1 · đủ ', 'Hole 3 · board 1 · first to ') + GOAL : T('Lượt ', 'Inning ') + g.inning + ' · ' + pts(g, 0) + ' – ' + pts(g, 1)),
  fire(g, i, a) { g.clk = 0; throwBag(g, i, a); g.used[i]++; Hub.sound.tone(330, 0.08, 'sine', 0.05); },
  update(dt, g, A) { const t0 = g.thud, d0 = g.drop; let mv = false; const n = Math.ceil(dt * 120); for (let k = 0; k < n; k++) mv = step(g, dt / n); if (g.thud !== t0 && g.thud) { Hub.sound.tone(g.thud.ob ? 150 : 90, 0.1, 'triangle', 0.09); A.P.burst(g.thud.x, g.thud.y, g.thud.ob ? '#c9a77a' : '#7cc27a', 6, 50, 0); } if (g.drop !== d0 && g.drop) { Hub.sound.tone(660, 0.15, 'sine', 0.1); A.P.burst(HX, HY, COLS[g.drop.p], 18, 110, 0); } return !mv; },
  settle(g, i, A) { const humanT = !A.cpu() || i === 0; const b = g.bags[g.bags.length - 1]; if (b.hole) { g.holes[i]++; if (humanT) { Hub.unlock('hole'); if (g.holes[i] >= 4) Hub.unlock('four'); } } else g.holes[i] = Math.min(g.holes[i], g.holes[i]);
    if (g.used[0] + g.used[1] < PER * 2) { const nx = g.used[1 - i] < PER ? 1 - i : i; return A.next(nx, b.hole ? T('VÀO LỖ! +3', 'IN THE HOLE! +3') : b.ob ? T('Trên ván +1', 'On the board +1') : '', ''); }
    const a0 = pts(g, 0), a1 = pts(g, 1), d = Math.abs(a0 - a1), w = a0 > a1 ? 0 : a1 > a0 ? 1 : -1; if (w >= 0) g.pts[w] += d; if (humanT && g.holes[i] >= 4 && g.used[i] === PER) Hub.unlock('four');
    const msg = w < 0 ? T('Hòa lượt – không ai ghi điểm', 'Cancelled out – no score') : A.name(w) + ' +' + d;
    if (g.pts[0] >= GOAL || g.pts[1] >= GOAL) return A.end(g.pts[0] > g.pts[1] ? 0 : g.pts[1] > g.pts[0] ? 1 : -1, [g.pts.join(' – ')]);
    g.bags = []; g.used = [0, 0]; g.holes = [0, 0]; g.inning++; if (w >= 0) g.first = w; newWind(g, A); A.next(g.first, msg, T('Gió mới: ', 'New wind: ') + windTxt(g)); },
  ai(g, i) { let best = null, bv = -1e9; for (let da = -0.08; da <= 0.081; da += 0.02) for (let p = 0.7; p <= 1.001; p += 0.025) { const a = { ang: -Math.PI / 2 + da, pow: p }; const s = simThrow(g, i, a); const v = pts(s, i) * 3 - pts(s, 1 - i) * 3 + (s.bags[s.bags.length - 1].ob ? -Math.hypot(s.bags[s.bags.length - 1].x - HX, s.bags[s.bags.length - 1].y - HY) / 60 : 0) + Math.random() * 0.1; if (v > bv) { bv = v; best = a; } } return best; },
  aiErr: () => ({ ang: 0.07, pow: 0.055 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) {
    ctx.fillStyle = '#bfe3a8'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(80,140,70,.18)'; for (let k = 0; k < 90; k++) { const x = (k * 113) % W, y = 40 + (k * 67) % (H - 40); ctx.fillRect(x, y, 2, 6); }
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(BX0 + 6, BY0 + 8, BX1 - BX0, BY1 - BY0); ctx.fillStyle = '#d9a86a'; ctx.fillRect(BX0, BY0, BX1 - BX0, BY1 - BY0); ctx.fillStyle = '#c4924f'; ctx.fillRect(BX0, BY1 - 12, BX1 - BX0, 12); ctx.strokeStyle = '#a97a3e'; ctx.lineWidth = 3; ctx.strokeRect(BX0, BY0, BX1 - BX0, BY1 - BY0);
    ctx.fillStyle = '#7b68c8'; ctx.globalAlpha = 0.25; ctx.fillRect(BX0 + 14, BY0 + 70, BX1 - BX0 - 28, 6); ctx.globalAlpha = 1;
    ctx.fillStyle = '#3b2a1a'; ctx.beginPath(); ctx.arc(HX, HY, HR, 0, 7); ctx.fill();
    // cờ gió
    const wx = 300, wy = 90; ctx.strokeStyle = '#655e85'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx, wy + 60); ctx.stroke(); const wl = Math.min(1, Math.abs(g.wind) / 40), dir = Math.sign(g.wind) || 1; ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + dir * 18 * (0.4 + wl), wy + 6 + Math.sin(t * 8) * 3 * wl, wx + dir * 34 * (0.3 + wl), wy + 10); ctx.lineTo(wx, wy + 20); ctx.fill(); text(ctx, windTxt(g), wx, wy + 76, 11, '#352d5c', 'center', 900);
    if (A.state === 'aim') { const a = A.aim, dist = 120 + a.pow * 420, lx = OX + Math.cos(a.ang) * dist, ly = OY + Math.sin(a.ang) * dist; ctx.strokeStyle = COLS[A.cur]; ctx.globalAlpha = 0.5; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(OX, OY); ctx.quadraticCurveTo((OX + lx) / 2, (OY + ly) / 2 - 110, lx, ly); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.beginPath(); ctx.ellipse(lx, ly, 13, 9, 0, 0, 7); ctx.strokeStyle = COLS[A.cur]; ctx.lineWidth = 2; ctx.stroke(); bag(ctx, OX, OY, 0, A.cur, 0); ctx.fillStyle = 'rgba(53,45,92,.22)'; ctx.fillRect(W - 22, 380, 8, 150); ctx.fillStyle = '#f2c14e'; ctx.fillRect(W - 22, 530 - a.pow * 150, 8, a.pow * 150); }
    for (const b of g.bags.filter((b) => !b.hole).sort((a, b) => a.h - b.h)) bag(ctx, b.x, b.y, b.h, b.p, b.rot);
    for (const i of [0, 1]) for (let k = 0; k < PER; k++) { ctx.globalAlpha = k < PER - g.used[i] ? 1 : 0.2; ctx.fillStyle = COLS[i]; ctx.fillRect(i ? W - 24 - k * 14 : 12 + k * 14, 40, 10, 10); } ctx.globalAlpha = 1;
  }
});
function windTxt(g) { const v = Math.round(Math.abs(g.wind) / 4); return v ? (g.wind < 0 ? '← ' : '') + T('Gió ', 'Wind ') + v + (g.wind > 0 ? ' →' : '') : T('Lặng gió', 'No wind'); }
function bag(ctx, x, y, h, p, rot) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x + 2 + h * 0.1, y + 3 + h * 0.2, BAG, BAG * 0.7, 0, 0, 7); ctx.fill(); ctx.save(); ctx.translate(x, y - h); ctx.rotate(rot); const s = BAG * (1 + h / 300); ctx.fillStyle = COLS[p]; ctx.beginPath(); ctx.roundRect(-s, -s, s * 2, s * 2, 4); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.setLineDash([2, 2]); ctx.lineWidth = 1; ctx.strokeRect(-s + 2.5, -s + 2.5, s * 2 - 5, s * 2 - 5); ctx.setLineDash([]); ctx.restore(); }
