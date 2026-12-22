// Bi-a Lỗ – bàn 6 lỗ, Tím 7 bi, Hồng 7 bi và bi đen số 8. Đưa hết bi của mình vào lỗ rồi mới được đánh bi 8 để thắng.
import { turns, Hub, T, text, COLS, collide, friction } from './turns.js';
const W = 360, H = 600, X0 = 42, X1 = 318, Y0 = 72, Y1 = 556, YM = (Y0 + Y1) / 2, BR = 9, PR = 17, VMAX = 1100;
const POCK = [[X0, Y0], [X1, Y0], [X0, YM], [X1, YM], [X0, Y1], [X1, Y1]];
const HEAD = [180, Y1 - 110];
function rack() { const b = [{ x: HEAD[0], y: HEAD[1], vx: 0, vy: 0, r: BR, k: 'c' }]; const ax = 180, ay = Y0 + 120, order = ['p', 'k', 'p', 'k', '8', 'p', 'p', 'k', 'p', 'k', 'k', 'p', 'k', 'p', 'k'];
  let n = 0; for (let row = 0; row < 5; row++) for (let j = 0; j <= row; j++) { const x = ax + (j - row / 2) * (BR * 2 + 0.6), y = ay - row * (BR * 1.75); b.push({ x, y, vx: 0, vy: 0, r: BR, k: order[n++] }); } return b; }
const own = (i) => (i ? 'k' : 'p');
function step(g, dt, ev) {
  const bs = g.balls.filter((b) => !b.out);
  for (const b of bs) { b.x += b.vx * dt; b.y += b.vy * dt; friction(b, dt, 95, 0.32);
    for (const [px, py] of POCK) if (Math.hypot(b.x - px, b.y - py) < PR) { b.out = true; b.vx = b.vy = 0; ev.pot.push(b); break; }
    if (b.out) continue;
    const nearC = (v, a, m) => Math.abs(v - a) < m;
    if (b.x < X0 + BR && !(nearC(b.y, Y0, 26) || nearC(b.y, Y1, 26) || nearC(b.y, YM, 18))) { b.x = X0 + BR; b.vx = Math.abs(b.vx) * 0.78; ev.rail++; }
    if (b.x > X1 - BR && !(nearC(b.y, Y0, 26) || nearC(b.y, Y1, 26) || nearC(b.y, YM, 18))) { b.x = X1 - BR; b.vx = -Math.abs(b.vx) * 0.78; ev.rail++; }
    if (b.y < Y0 + BR && !(nearC(b.x, X0, 26) || nearC(b.x, X1, 26))) { b.y = Y0 + BR; b.vy = Math.abs(b.vy) * 0.78; ev.rail++; }
    if (b.y > Y1 - BR && !(nearC(b.x, X0, 26) || nearC(b.x, X1, 26))) { b.y = Y1 - BR; b.vy = -Math.abs(b.vy) * 0.78; ev.rail++; }
    if (b.x < X0 - 14 || b.x > X1 + 14 || b.y < Y0 - 14 || b.y > Y1 + 14) { b.out = true; ev.pot.push(b); } }
  for (let a = 0; a < bs.length; a++) for (let c = a + 1; c < bs.length; c++) { const A = bs[a], B = bs[c]; if (A.out || B.out) continue; const hit = collide(A, B, 0.95); if (hit) { if (!ev.first && (A.k === 'c' || B.k === 'c')) ev.first = A.k === 'c' ? B.k : A.k; ev.hits.push(hit); } }
  return bs.some((b) => !b.out && (b.vx || b.vy));
}
function shoot(g, ang, pow) { const c = g.balls[0]; c.vx = Math.cos(ang) * pow * VMAX; c.vy = Math.sin(ang) * pow * VMAX; }
const left = (g, k) => g.balls.filter((b) => b.k === k && !b.out).length;
function judge(g, i, ev) { // trả về {foul, keep, win, lose}
  const mine = own(i), cleared = left(g, mine) === 0 && !ev.pot.some((b) => b.k === mine) ? true : false;
  const pre = ev.pre; // số bi của mình còn lại trước cú đánh
  const scratch = ev.pot.some((b) => b.k === 'c'), eight = ev.pot.some((b) => b.k === '8');
  const wantFirst = pre === 0 ? '8' : mine; const foul = scratch || !ev.first || ev.first !== wantFirst;
  if (eight) return pre === 0 && !foul ? { win: true } : { lose: true };
  const potOwn = ev.pot.some((b) => b.k === mine);
  return { foul, keep: potOwn && !foul, scratch };
}
function simulate(g, i, ang, pow) { const s = { balls: g.balls.map((b) => ({ ...b })) }; const ev = { pot: [], first: null, hits: [], rail: 0, pre: left(g, own(i)) }; shoot(s, ang, pow); for (let k = 0; k < 1500; k++) { if (!step(s, 1 / 160, ev)) break; } const r = judge(s, i, ev); let v = r.win ? 1000 : r.lose ? -1000 : (r.foul ? -40 : 0) + ev.pot.filter((b) => b.k === own(i)).length * 30 - ev.pot.filter((b) => b.k === own(1 - i)).length * 12 + (r.keep ? 15 : 0);
  if (!r.foul && !r.win && !r.lose) { const c = s.balls[0]; let best = 0; for (const b of s.balls) if (!b.out && b.k === (left(s, own(i)) ? own(i) : '8')) for (const [px, py] of POCK) { const d = Math.hypot(b.x - c.x, b.y - c.y); if (d < 260) best = Math.max(best, 6 - d / 60); } v += best; }
  return v; }
function candidates(g, i) { const c = g.balls[0], tgt = left(g, own(i)) ? own(i) : '8', out = [];
  for (const b of g.balls) if (!b.out && b.k === tgt) { for (const [px, py] of POCK) { const dx = px - b.x, dy = py - b.y, d = Math.hypot(dx, dy); const gx = b.x - dx / d * BR * 2, gy = b.y - dy / d * BR * 2; const ang = Math.atan2(gy - c.y, gx - c.x); const cut = Math.abs(((ang - Math.atan2(dy, dx) + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (cut > 1.3) continue; const d1 = Math.hypot(gx - c.x, gy - c.y); const pow = Math.min(1, 0.22 + (d1 + d * 1.6) / 1500 / Math.max(0.35, Math.cos(cut))); out.push([ang, pow]); }
    out.push([Math.atan2(b.y - c.y, b.x - c.x), 0.45]); }
  if (!out.length) out.push([-Math.PI / 2, 0.5]); return out; }
let G;
turns({
  wide: 1200, center: true, /* [w20] màn hình rộng: bàn giữ ở giữa, hai bên nối dài nền */
  W, H, aimMode: 'pull', pull: 150, angSpeed: 0.7,
  names: (i, mode) => (mode === 'duo' ? (i ? T('Hồng', 'Pink') : T('Tím', 'Purple')) : i ? T('Máy (Hồng)', 'CPU (Pink)') : T('Bạn (Tím)', 'You (Purple)')),
  init: () => (G = { balls: rack(), ev: null, cueBack: false, best: 0, run: 0 }),
  aim0: (g, i) => { const c = g.balls[0]; const tg = g.balls.find((b) => !b.out && b.k === (left(g, own(i)) ? own(i) : '8')); return { ang: tg ? Math.atan2(tg.y - c.y, tg.x - c.x) : -Math.PI / 2, pow: 0.55 }; },
  start(g) { const c = g.balls[0]; if (c.out) { c.out = false; c.x = HEAD[0]; c.y = HEAD[1]; c.vx = c.vy = 0; for (let k = 0; k < 40 && g.balls.some((b) => b !== c && !b.out && Math.hypot(b.x - c.x, b.y - c.y) < BR * 2.2); k++) c.x += (k % 2 ? -1 : 1) * k * 3; } },
  score: (g) => [7 - left(g, 'p'), 7 - left(g, 'k')],
  status: (g, A) => (A.state === 'ready' ? T('Tím: bi tím · Hồng: bi hồng · bi 8 cuối cùng', 'Purple vs Pink · the 8 goes last') : ''),
  fire(g, i, a, A) { g.ev = { pot: [], first: null, hits: [], rail: 0, pre: left(g, own(i)) }; shoot(g, a.ang, a.pow); Hub.sound.tone(180 + a.pow * 200, 0.07, 'triangle', 0.1); },
  update(dt, g, A) { let mv = false; const n = Math.ceil(dt / (1 / 240)); const h0 = g.ev.hits.length, p0 = g.ev.pot.length; for (let k = 0; k < n; k++) mv = step(g, dt / n, g.ev); for (const v of g.ev.hits.slice(h0)) Hub.sound.tone(900, 0.03, 'sine', Math.min(0.12, v / 6000)); for (const b of g.ev.pot.slice(p0)) { A.P.burst(b.x, b.y, b.k === 'p' ? COLS[0] : b.k === 'k' ? COLS[1] : b.k === '8' ? '#352d5c' : '#fff', 12, 90, 0); Hub.sound.tone(240, 0.12, 'sine', 0.1); } return !mv; },
  settle(g, i, A) { const r = judge(g, i, g.ev); const humanTurn = !A.cpu() || i === 0;
    if (r.win) { if (humanTurn && g.run >= 3) Hub.unlock('run'); return A.end(i); } if (r.lose) return A.end(1 - i, [T('Bi 8 vào lỗ quá sớm!', 'The 8 went down too early!')]);
    const potN = g.ev.pot.filter((b) => b.k === own(i)).length; if (r.keep) { g.run += potN; if (humanTurn && potN >= 2) Hub.unlock('double'); return A.next(i, T('Vào lỗ!', 'Potted!'), T('Đánh tiếp', 'Shoot again')); }
    g.run = 0; A.next(1 - i, r.foul ? (r.scratch ? T('Bi cái rơi lỗ!', 'Scratch!') : T('Phạm lỗi!', 'Foul!')) : T('Hụt…', 'Missed…'), r.foul ? (g.ev.first ? T('Phải chạm bi của mình trước', 'You must hit your own ball first') : T('Không chạm bi nào', 'No ball was hit')) : ''); },
  ai(g, i) { let best = null, bv = -1e9; for (const [ang, pow] of candidates(g, i)) for (const da of [0]) for (const dp of [0, 0.14]) { const v = simulate(g, i, ang + da, Math.min(1, pow + dp)); if (v > bv) { bv = v; best = { ang: ang + da, pow: Math.min(1, pow + dp) }; } } return best; },
  aiErr: () => ({ ang: 0.045, pow: 0.07 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) {
    ctx.fillStyle = '#f4eee6'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#8a5a3c'; ctx.beginPath(); ctx.roundRect(X0 - 24, Y0 - 24, X1 - X0 + 48, Y1 - Y0 + 48, 20); ctx.fill();
    ctx.fillStyle = '#5a9a7c'; ctx.fillRect(X0 - 8, Y0 - 8, X1 - X0 + 16, Y1 - Y0 + 16); ctx.fillStyle = '#69b28f'; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X0, HEAD[1]); ctx.lineTo(X1, HEAD[1]); ctx.stroke();
    for (const [px, py] of POCK) { ctx.fillStyle = '#2a2440'; ctx.beginPath(); ctx.arc(px, py, PR, 0, 7); ctx.fill(); }
    for (let k = 0; k < 6; k++) { ctx.fillStyle = '#f6e6c8'; ctx.beginPath(); ctx.arc(X0 + (X1 - X0) * (k + 1) / 7, Y0 - 16, 2.2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(X0 + (X1 - X0) * (k + 1) / 7, Y1 + 16, 2.2, 0, 7); ctx.fill(); }
    const c = g.balls[0];
    if (A.state === 'aim' && !c.out) { const a = A.aim, dx = Math.cos(a.ang), dy = Math.sin(a.ang); let hitT = 1e9, hb = null; for (const b of g.balls) if (b !== c && !b.out) { const ox = b.x - c.x, oy = b.y - c.y, p = ox * dx + oy * dy; if (p <= 0) continue; const q = ox * ox + oy * oy - p * p, rr = 4 * BR * BR; if (q > rr) continue; const tt = p - Math.sqrt(rr - q); if (tt < hitT) { hitT = tt; hb = b; } }
      let wl = 1e9; for (const [lim, v] of [[X0 + BR, dx < 0 ? (X0 + BR - c.x) / dx : 1e9], [X1 - BR, dx > 0 ? (X1 - BR - c.x) / dx : 1e9], [Y0 + BR, dy < 0 ? (Y0 + BR - c.y) / dy : 1e9], [Y1 - BR, dy > 0 ? (Y1 - BR - c.y) / dy : 1e9]]) wl = Math.min(wl, v);
      const L = Math.min(hitT, wl), human = A.human();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.setLineDash([5, 6]); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + dx * L, c.y + dy * L); ctx.stroke(); ctx.setLineDash([]);
      if (hb && hitT <= wl) { const gx = c.x + dx * hitT, gy = c.y + dy * hitT; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(gx, gy, BR, 0, 7); ctx.stroke(); const nx = hb.x - gx, ny = hb.y - gy, nn = Math.hypot(nx, ny); if (human) { ctx.strokeStyle = 'rgba(242,193,78,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hb.x, hb.y); ctx.lineTo(hb.x + nx / nn * 70, hb.y + ny / nn * 70); ctx.stroke(); } }
      const back = 16 + a.pow * 60; ctx.strokeStyle = '#c9925a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(c.x - dx * back, c.y - dy * back); ctx.lineTo(c.x - dx * (back + 190), c.y - dy * (back + 190)); ctx.stroke(); ctx.strokeStyle = '#f6e6c8'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(c.x - dx * back, c.y - dy * back); ctx.lineTo(c.x - dx * (back + 8), c.y - dy * (back + 8)); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = 'rgba(53,45,92,.25)'; ctx.fillRect(W - 14, Y0 + 40, 8, 200); ctx.fillStyle = a.pow > 0.8 ? '#e8536f' : '#f2c14e'; ctx.fillRect(W - 14, Y0 + 240 - a.pow * 200, 8, a.pow * 200); }
    for (const b of g.balls) if (!b.out) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.arc(b.x + 2, b.y + 3, BR, 0, 7); ctx.fill(); ctx.fillStyle = b.k === 'c' ? '#fffaf0' : b.k === '8' ? '#2a2440' : b.k === 'p' ? COLS[0] : COLS[1]; ctx.beginPath(); ctx.arc(b.x, b.y, BR, 0, 7); ctx.fill(); if (b.k === '8') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, 4.2, 0, 7); ctx.fill(); text(ctx, '8', b.x, b.y + 2.6, 6.5, '#2a2440', 'center', 900); } ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(b.x - 3, b.y - 3, 2.6, 0, 7); ctx.fill(); }
    for (const i of [0, 1]) { const k = own(i), n = left(g, k); for (let j = 0; j < 7; j++) { ctx.globalAlpha = j < 7 - n ? 1 : 0.22; ctx.fillStyle = COLS[i]; ctx.beginPath(); ctx.arc(i ? W - 20 - j * 15 : 20 + j * 15, 42, 5.5, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
  }
});
