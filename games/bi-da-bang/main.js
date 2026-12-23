// Bi Đá Băng – mỗi bên 4 viên đá mỗi ván, 4 ván. Đẩy đá trượt vào hồng tâm, giữ màn hình/Space để chà băng cho đá đi xa và thẳng hơn.
import { turns, Hub, T, text, COLS, collide } from './turns.js';
const W = 360, H = 600, SX0 = 66, SX1 = 294, HX = 180, HY = 150, R12 = 66, SR = 12, HOG = 360, BACK = 62, START = 548, ENDS = 4, PER = 4;
const ring = [[66, '#9fc7f0'], [46, '#fff'], [26, '#f6a6c5'], [8, '#fff']];
function sim(g, dt, sweep) {
  const st = g.stones.filter((s) => !s.out);
  for (const s of st) { const v = Math.hypot(s.vx, s.vy); if (!v) continue; const fr = s.live && sweep ? 21 : 30; const nv = Math.max(0, v - fr * dt);
    if (s.live) { const curl = s.spin * (sweep ? 0.55 : 1) * 11 * Math.min(1.5, 120 / Math.max(40, v)); s.vx += curl * dt; }
    const k = nv / v; s.vx *= k; s.vy *= k; if (nv < 1.5) { s.vx = s.vy = 0; s.live = false; } s.x += s.vx * dt; s.y += s.vy * dt; s.rot = (s.rot || 0) + s.spin * dt * 2;
    if (s.x < SX0 + SR || s.x > SX1 - SR || s.y < BACK - SR) { s.out = true; s.vx = s.vy = 0; } }
  for (let a = 0; a < st.length; a++) for (let b = a + 1; b < st.length; b++) { const A = st[a], B = st[b]; if (A.out || B.out) continue; if (collide(A, B, 0.85)) { g.clack++; A.live = B.live = false; } }
  return st.some((s) => !s.out && (s.vx || s.vy));
}
function finishRoll(g) { for (const s of g.stones) if (!s.out && s.y > HOG && !s.vx && !s.vy && !s.inPlay) { s.out = true; } for (const s of g.stones) if (!s.out) s.inPlay = true; }
function endScore(g) { const st = g.stones.filter((s) => !s.out).map((s) => ({ p: s.p, d: Math.hypot(s.x - HX, s.y - HY) })).filter((s) => s.d <= R12 + SR).sort((a, b) => a.d - b.d); if (!st.length) return [-1, 0]; const w = st[0].p; let n = 0; for (const s of st) { if (s.p !== w) break; n++; } return [w, n]; }
function launch(g, p, a) { const sp = 90 + a.pow * 150; g.stones.push({ x: HX + (a.off || 0), y: START, vx: Math.cos(a.ang) * sp, vy: Math.sin(a.ang) * sp, r: SR, m: 1, p, spin: a.spin || 0, live: true }); }
function evalPos(g, p) { const [w, n] = endScore(g); let v = w === p ? n * 10 : w === 1 - p ? -n * 10 : 0; for (const s of g.stones) if (!s.out && s.p === p) { const d = Math.hypot(s.x - HX, s.y - HY); if (d < R12 + SR) v += (R12 - d) / 30; else if (s.y > HY && s.y < HOG && Math.abs(s.x - HX) < 40) v += 0.6; } return v; }
let G;
turns({
  wide: 1200, center: true, /* [w20] màn hình rộng: bàn giữ ở giữa, hai bên nối dài nền */
  W, H, aimMode: 'pull', pull: 140, angSpeed: 0.18,
  names: (i, mode) => (mode === 'duo' ? (i ? T('Hồng', 'Pink') : T('Tím', 'Purple')) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: () => (G = { stones: [], end: 0, thrown: [0, 0], pts: [0, 0], hammer: 1, spin: [1, 1], clack: 0, sweepT: 0, hist: [] }),
  first: (g) => 1 - g.hammer,
  aim0: (g, i) => ({ ang: -Math.PI / 2, pow: 0.48, spin: g.spin[i] }),
  clamp(a) { a.ang = Math.max(-Math.PI / 2 - 0.16, Math.min(-Math.PI / 2 + 0.16, a.ang)); },
  tapAt(x, y, g, A) { for (const [bx, v] of [[34, -1], [W - 34, 1]]) if (Math.hypot(x - bx, y - (START - 10)) < Math.max(28, 30 / (A.pxs || 1))) { g.spin[A.cur] = v; A.setAim({ spin: v }); Hub.sound.tone(620, 0.05, 'sine', 0.05); return true; } return false; },
  key(c, g, A) { if (A.state === 'aim' && A.human() && (c === 'KeyQ' || c === 'KeyE')) { g.spin[A.cur] = c === 'KeyQ' ? -1 : 1; A.setAim({ spin: g.spin[A.cur] }); } },
  score: (g) => g.pts,
  status: (g, A) => (A.state === 'ready' ? T('4 ván · giữ để chà băng', '4 ends · hold to sweep') : T('Ván ', 'End ') + (g.end + 1) + '/' + ENDS + ' · ' + T('đá ', 'stone ') + (g.thrown[A.cur] + 1) + '/' + PER),
  fire(g, i, a) { g.clack = 0; launch(g, i, { ...a, spin: g.spin[i] }); g.thrown[i]++; Hub.sound.tone(140, 0.25, 'sine', 0.07); },
  update(dt, g, A) { const sw = A.human() ? A.holding : g.aiSweep && g.stones[g.stones.length - 1].y < g.aiSweep; if (sw) { g.sweepT += dt; if (Math.random() < dt * 14) Hub.sound.tone(2000 + Math.random() * 800, 0.02, 'sawtooth', 0.015); } g.sweeping = sw; const c0 = g.clack; let mv = false; const n = Math.ceil(dt * 200); for (let k = 0; k < n; k++) mv = sim(g, dt / n, sw); if (g.clack > c0) { Hub.sound.tone(520, 0.08, 'square', 0.07); const s = g.stones[g.stones.length - 1]; A.P.burst(s.x, s.y - SR, '#fff', 6, 60, 0); } return !mv; },
  settle(g, i, A) { g.sweeping = false; finishRoll(g); const humanT = !A.cpu() || i === 0; const s = g.stones[g.stones.length - 1]; if (humanT && !s.out && Math.hypot(s.x - HX, s.y - HY) < 8) Hub.unlock('button');
    if (g.thrown[0] + g.thrown[1] < PER * 2) { const nx = g.thrown[1 - i] < PER ? 1 - i : i; const [w] = endScore(g); return A.next(nx, w < 0 ? '' : A.name(w) + T(' đang giữ điểm', ' is holding'), ''); }
    const [w, n] = endScore(g); if (w >= 0) { g.pts[w] += n; g.hammer = 1 - w; if ((!A.cpu() || w === 0) && n >= 3) Hub.unlock('three'); } g.hist.push([w, n]); g.end++;
    const msg = w < 0 ? T('Ván trắng', 'Blank end') : A.name(w) + ' +' + n;
    if (g.end >= ENDS && g.pts[0] !== g.pts[1]) return A.end(g.pts[0] > g.pts[1] ? 0 : 1, [g.pts.join(' – ')]); if (g.end >= ENDS + 2) return A.end(-1, [g.pts.join(' – ')]);
    g.stones = []; g.thrown = [0, 0]; A.next(1 - g.hammer, msg, g.end >= ENDS ? T('Ván phụ quyết định!', 'Extra end!') : T('Ván ', 'End ') + (g.end + 1) + ' · ' + T('đá cuối: ', 'hammer: ') + A.name(g.hammer)); },
  ai(g, i) { let best = null, bv = -1e9; const base = g.stones.map((s) => ({ ...s }));
    const tryS = (ang, pow, spin) => { const s = { stones: base.map((q) => ({ ...q })), clack: 0 }; launch(s, i, { ang, pow, spin }); for (let k = 0; k < 1600; k++) if (!sim(s, 1 / 100, false)) break; finishRoll(s); const v = evalPos(s, i) + Math.random() * 0.05; if (v > bv) { bv = v; best = { ang, pow, spin }; } };
    for (const spin of [-1, 1]) for (let da = -0.1; da <= 0.1; da += 0.025) for (const pow of [0.38, 0.43, 0.47, 0.5, 0.53, 0.57, 0.62, 0.75, 0.95]) tryS(-Math.PI / 2 + da, pow, spin);
    const b0 = best; for (let da = -0.012; da <= 0.0121; da += 0.004) for (let dp = -0.03; dp <= 0.031; dp += 0.01) tryS(b0.ang + da, Math.max(0.05, Math.min(1, b0.pow + dp)), b0.spin);
    g.spin[i] = best.spin; g.aiSweep = 0; return best; },
  aiErr: () => ({ ang: 0.012, pow: 0.035 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) {
    ctx.fillStyle = '#e7eef8'; ctx.fillRect(0, 0, W, H);
    const ice = ctx.createLinearGradient(0, 0, 0, H); ice.addColorStop(0, '#f7fbff'); ice.addColorStop(1, '#e9f3ff'); ctx.fillStyle = ice; ctx.fillRect(SX0, 34, SX1 - SX0, H);
    ctx.fillStyle = '#c3d3ea'; ctx.fillRect(SX0 - 6, 34, 6, H); ctx.fillRect(SX1, 34, 6, H);
    for (const [r, c] of ring) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(HX, HY, r, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(HX, 34); ctx.lineTo(HX, H); ctx.moveTo(SX0, HY); ctx.lineTo(SX1, HY); ctx.stroke();
    ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(SX0, HOG); ctx.lineTo(SX1, HOG); ctx.stroke(); ctx.strokeStyle = '#7b68c8'; ctx.beginPath(); ctx.moveTo(SX0, BACK); ctx.lineTo(SX1, BACK); ctx.stroke();
    text(ctx, T('vạch giới hạn', 'hog line'), SX1 - 4, HOG - 6, 9, '#e8536f', 'right', 800);
    if (A.state === 'aim') { const a = A.aim, sp = 90 + a.pow * 150, spin = g.spin[A.cur]; let x = HX, y = START, vx = Math.cos(a.ang) * sp, vy = Math.sin(a.ang) * sp; ctx.strokeStyle = COLS[A.cur]; ctx.globalAlpha = 0.5; ctx.setLineDash([4, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 900; k++) { const dt = 1 / 60, v = Math.hypot(vx, vy); if (v < 2) break; const nv = Math.max(0, v - 30 * dt); vx += spin * 11 * Math.min(1.5, 120 / Math.max(40, v)) * dt; vx *= nv / v; vy *= nv / v; x += vx * dt; y += vy * dt; if (k % 3 === 0) ctx.lineTo(x, y); if (y < BACK) break; } ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.fillStyle = COLS[A.cur]; ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
      stone(ctx, HX, START, A.cur, 0); ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.fillRect(W - 22, 380, 8, 150); ctx.fillStyle = '#f2c14e'; ctx.fillRect(W - 22, 530 - a.pow * 150, 8, a.pow * 150);
      if (A.human()) for (const [bx, v, l] of [[34, -1, '↺'], [W - 34, 1, '↻']]) { const k = Math.max(1, Math.min(1.35, 24 / (22 * (A.pxs || 1)))); ctx.save(); ctx.translate(bx, START - 10); ctx.scale(k, k); ctx.translate(-bx, -(START - 10)); /* [w27] nút xoáy to hơn trên màn nhỏ */ ctx.fillStyle = spin === v ? COLS[A.cur] : 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(bx, START - 10, 22, 0, 7); ctx.fill(); text(ctx, l, bx, START - 2, 20, spin === v ? '#fff' : COLS[A.cur], 'center', 900); ctx.restore(); } }
    for (const s of g.stones) if (!s.out) stone(ctx, s.x, s.y, s.p, s.rot || 0);
    if (g.sweeping) { const s = g.stones[g.stones.length - 1]; if (s) for (const k of [-1, 1]) { const bx = s.x + k * 16 + Math.sin(t * 30) * 6, by = s.y - 26; ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + k * 10, by + 30); ctx.stroke(); ctx.fillStyle = '#f2c14e'; ctx.fillRect(bx - 8, by - 3, 16, 6); } text(ctx, T('ĐANG CHÀ BĂNG', 'SWEEPING'), W / 2, H - 30, 13, '#3f7fd0', 'center', 900); }
    else if (A.state === 'fly' && A.human()) text(ctx, T('Giữ màn hình / Space để chà băng', 'Hold screen / Space to sweep'), W / 2, H - 30, 12, '#655e85', 'center', 800);
    for (const i of [0, 1]) for (let k = 0; k < PER; k++) { ctx.globalAlpha = k < PER - g.thrown[i] ? 1 : 0.2; ctx.fillStyle = COLS[i]; ctx.beginPath(); ctx.arc(i ? W - 18 - k * 13 : 18 + k * 13, 46, 5, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    g.hist.forEach(([w, n], k) => text(ctx, w < 0 ? '–' : '+' + n, W / 2 - 30 + k * 20, 48, 10, w < 0 ? '#9a93b8' : COLS[w], 'center', 900));
  }
});
function stone(ctx, x, y, p, rot) { ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.arc(x + 2, y + 3, SR, 0, 7); ctx.fill(); ctx.fillStyle = '#9aa0b5'; ctx.beginPath(); ctx.arc(x, y, SR, 0, 7); ctx.fill(); ctx.fillStyle = COLS[p]; ctx.beginPath(); ctx.arc(x, y, SR * 0.68, 0, 7); ctx.fill(); ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = '#fff'; ctx.fillRect(-2, -SR * 0.6, 4, SR * 0.7); ctx.restore(); }
