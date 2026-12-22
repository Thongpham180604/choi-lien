// Lăn Ki – bowling 5 khung cho 2 người. Chọn chỗ đứng, độ xoáy, kéo lùi để lăn bóng. Strike, spare và điểm thưởng như bowling thật.
import { turns, Hub, T, text, COLS, collide } from './turns.js';
const W = 360, H = 600, LX0 = 112, LX1 = 248, LC = 180, FOUL = 520, PINY = 118, BR = 12, PRR = 7.5, FR = 5;
const PINS = []; for (let r = 0; r < 4; r++) for (let j = 0; j <= r; j++) PINS.push([LC + (j - r / 2) * 26, PINY - r * 22]);
function newRack() { return PINS.map(([x, y], k) => ({ x, y, vx: 0, vy: 0, r: PRR, m: 0.42, k, x0: x, y0: y, down: false, gone: false })); }
function sim(g, dt) { // trả về còn chuyển động không
  const b = g.ball; if (b && !b.done) {
    b.vx += b.spin * 85 * dt * (b.vy < -60 ? 1 : 0); b.x += b.vx * dt; b.y += b.vy * dt;
    if (!b.gut && (b.x < LX0 + 2 || b.x > LX1 - 2)) { b.gut = true; b.vx = 0; b.x = b.x < LC ? LX0 - 9 : LX1 + 9; }
    if (b.y < PINY - 90) b.done = true; }
  const ps = g.pins.filter((p) => !p.gone);
  for (const p of ps) { p.x += p.vx * dt; p.y += p.vy * dt; const v = Math.hypot(p.vx, p.vy); if (v) { const nv = Math.max(0, v - 260 * dt); p.vx *= nv / v; p.vy *= nv / v; p.rot = (p.rot || 0) + v * dt * 0.05; } if (Math.hypot(p.x - p.x0, p.y - p.y0) > 5 || v > 30) p.down = true; if (p.x < LX0 - 4 || p.x > LX1 + 4 || p.y < PINY - 95) { p.gone = true; p.down = true; } }
  if (b && !b.done && !b.gut) for (const p of ps) { b.m = 3.2; if (collide(b, p, 0.6)) g.hits++; }
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) collide(ps[i], ps[j], 0.7);
  return (b && !b.done) || ps.some((p) => Math.abs(p.vx) + Math.abs(p.vy) > 3);
}
function frameScores(rolls) { const out = []; let i = 0, tot = 0; for (let f = 0; f < FR; f++) { const a = rolls[i], b = rolls[i + 1], c = rolls[i + 2]; if (a == null) break;
  if (a === 10) { if (b == null || c == null) { out.push(null); break; } tot += 10 + b + c; i += 1; } else { if (b == null) { out.push(null); break; } if (a + b === 10) { if (c == null) { out.push(null); break; } tot += 10 + c; } else tot += a + b; i += 2; } out.push(tot); } return out; }
const total = (rolls) => { const f = frameScores(rolls).filter((v) => v != null); return f.length ? f[f.length - 1] : 0; };
function frameDone(fr) { const n = fr.length, last = fr.fi === FR - 1; if (!last) return fr[0] === 10 || n === 2; if (n < 2) return false; if (n === 2) return fr[0] + fr[1] < 10; return true; }
let G;
function rollSim(g, a) { const s = { ball: null, pins: g.pins.map((p) => ({ ...p })), hits: 0 }; launch(s, a); for (let k = 0; k < 900; k++) if (!sim(s, 1 / 180)) break; return s.pins.filter((p) => p.down).length; }
function launch(s, a) { const sp = 380 + a.pow * 420; s.ball = { x: a.sx, y: FOUL + 30, vx: Math.cos(a.ang) * sp, vy: Math.sin(a.ang) * sp, r: BR, m: 3.2, spin: a.spin, gut: false, done: false }; }
turns({
  wide: 1200, center: true, /* [w20] màn hình rộng: bàn giữ ở giữa, hai bên nối dài nền */
  W, H, aimMode: 'pull', pull: 140, angSpeed: 0.35,
  names: (i, mode) => (mode === 'duo' ? T('Người ', 'Player ') + (i + 1) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: () => (G = { rolls: [[], []], fr: [Object.assign([], { fi: 0 }), Object.assign([], { fi: 0 })], pins: newRack(), ball: null, hits: 0, sx: [LC, LC], spin: [0, 0], strikes: [0, 0], mark: '' }),
  aim0: (g, i) => ({ ang: -Math.PI / 2, pow: 0.72, sx: g.sx[i], spin: g.spin[i] }),
  clamp(a) { a.ang = Math.max(-Math.PI / 2 - 0.2, Math.min(-Math.PI / 2 + 0.2, a.ang)); },
  tapAt(x, y, g, A) { if (y > FOUL + 6 && y < FOUL + 60 && x > LX0 && x < LX1) { g.sx[A.cur] = Math.max(LX0 + BR + 2, Math.min(LX1 - BR - 2, x)); A.setAim({ sx: g.sx[A.cur] }); Hub.sound.tone(500, 0.04, 'sine', 0.05); return true; }
    for (const [bx, v] of [[50, -1], [W - 50, 1]]) if (Math.hypot(x - bx, y - (FOUL + 30)) < 30) { g.spin[A.cur] = g.spin[A.cur] === v ? 0 : v; A.setAim({ spin: g.spin[A.cur] }); Hub.sound.tone(620, 0.05, 'sine', 0.05); return true; } return false; },
  key(c, g, A) { if (A.state !== 'aim' || !A.human()) return; if (c === 'KeyQ') { g.spin[A.cur] = g.spin[A.cur] === -1 ? 0 : -1; A.setAim({ spin: g.spin[A.cur] }); } if (c === 'KeyE') { g.spin[A.cur] = g.spin[A.cur] === 1 ? 0 : 1; A.setAim({ spin: g.spin[A.cur] }); } if (c === 'KeyZ' || c === 'KeyC') { g.sx[A.cur] = Math.max(LX0 + BR + 2, Math.min(LX1 - BR - 2, g.sx[A.cur] + (c === 'KeyZ' ? -10 : 10))); A.setAim({ sx: g.sx[A.cur] }); } },
  start(g, i) { const fr = g.fr[i]; if (!fr.length || fr.fresh) { g.pins = newRack(); fr.fresh = false; } else g.pins = g.pins.filter((p) => !p.down).map((p) => ({ ...p, x: p.x0, y: p.y0, vx: 0, vy: 0 })); g.ball = null; },
  score: (g) => [total(g.rolls[0]), total(g.rolls[1])],
  status: (g, A) => (A.state === 'ready' ? T('5 khung · strike = 10 + 2 lần lăn sau', '5 frames · strike = 10 + next 2 rolls') : T('Khung ', 'Frame ') + (g.fr[A.cur].fi + 1) + '/' + FR + ' · ' + T('lần ', 'roll ') + (g.fr[A.cur].length + 1)),
  fire(g, i, a) { g.hits = 0; launch(g, { ...a, sx: g.sx[i], spin: g.spin[i] }); Hub.sound.tone(120, 0.3, 'sine', 0.08); },
  update(dt, g, A) { let mv = false; const n = Math.ceil(dt * 180); const h0 = g.hits; for (let k = 0; k < n; k++) mv = sim(g, dt / n); if (g.hits > h0) Hub.sound.tone(300 + Math.random() * 200, 0.05, 'square', 0.05); return !mv; },
  settle(g, i, A) { const fr = g.fr[i]; const knocked = g.pins.filter((p) => p.down && !p.counted).length; g.pins.forEach((p) => { if (p.down) p.counted = true; }); fr.push(knocked); g.rolls[i].push(knocked); const humanT = !A.cpu() || i === 0;
    const last = fr.fi === FR - 1; let m = knocked + T(' ki', ' pins'), sub = '';
    const standing = g.pins.filter((p) => !p.down).length;
    if (knocked === 10 && (fr.length === 1 || (last && (fr[fr.length - 2] === 10 || fr[fr.length - 2] + fr[fr.length - 3] === 10 || fr.length === 3)))) { m = 'STRIKE!'; g.strikes[i]++; if (humanT) { Hub.unlock('strike'); if (g.strikes[i] >= 3) Hub.unlock('turkey'); } A.P.burst(LC, PINY - 30, '#f2c14e', 30, 160, 0); }
    else if (standing === 0) { m = 'SPARE!'; if (humanT) Hub.unlock('spare'); }
    else if (g.ball && g.ball.gut && knocked === 0) m = T('Rãnh!', 'Gutter!');
    if (last && standing === 0 && fr.length < 3) fr.fresh = true;
    if (!frameDone(fr)) return A.next(i, m, T('Lăn tiếp', 'Roll again'));
    fr.fresh = true; const done = (k) => g.fr[k].fi >= FR; fr.fi++; fr.length = 0;
    if (done(0) && done(1)) { const a = total(g.rolls[0]), b = total(g.rolls[1]); if (humanT && (a >= 120 && i === 0)) Hub.unlock('big'); return A.end(a === b ? -1 : a > b ? 0 : 1, [a + ' – ' + b]); }
    A.next(done(1 - i) ? i : 1 - i, m, T('Khung ', 'Frame ') + Math.min(FR, g.fr[1 - i].fi + 1)); },
  ai(g, i) { let best = null, bv = -1; for (const sx of [LC - 30, LC - 14, LC, LC + 14, LC + 30]) for (const spin of [-1, 0, 1]) for (let da = -0.12; da <= 0.121; da += 0.03) { const a = { ang: -Math.PI / 2 + da, pow: 0.82, sx, spin }; const v = rollSim(g, a) + Math.random() * 0.3; if (v > bv) { bv = v; best = a; } } g.sx[i] = best.sx; g.spin[i] = best.spin; return best; },
  aiErr: () => ({ ang: 0.04, pow: 0.06 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) {
    ctx.fillStyle = '#efe7f6'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(123,104,200,.08)'; for (let k = 0; k < 9; k++) ctx.fillRect(0, 60 + k * 70, W, 30);
    ctx.fillStyle = '#c9bfe0'; ctx.fillRect(LX0 - 22, 30, LX1 - LX0 + 44, H);
    const gu = ctx.createLinearGradient(LX0 - 16, 0, LX0, 0); gu.addColorStop(0, '#6f668f'); gu.addColorStop(1, '#a59cc6'); ctx.fillStyle = gu; ctx.fillRect(LX0 - 16, 30, 16, H); const gu2 = ctx.createLinearGradient(LX1, 0, LX1 + 16, 0); gu2.addColorStop(0, '#a59cc6'); gu2.addColorStop(1, '#6f668f'); ctx.fillStyle = gu2; ctx.fillRect(LX1, 30, 16, H);
    const lg = ctx.createLinearGradient(LX0, 0, LX1, 0); lg.addColorStop(0, '#e8c99a'); lg.addColorStop(0.5, '#f3dcb6'); lg.addColorStop(1, '#e8c99a'); ctx.fillStyle = lg; ctx.fillRect(LX0, 30, LX1 - LX0, H);
    ctx.strokeStyle = 'rgba(160,110,60,.18)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = LX0 + 9; x < LX1; x += 9) { ctx.moveTo(x, 30); ctx.lineTo(x, H); } ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(LC - 18, 30, 36, H);
    for (let k = -3; k <= 3; k++) { const x = LC + k * 16, y = 330; ctx.fillStyle = '#b07a4a'; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 5, y + 4); ctx.lineTo(x - 5, y + 4); ctx.fill(); }
    ctx.fillStyle = '#e8536f'; ctx.fillRect(LX0, FOUL, LX1 - LX0, 3);
    for (const p of g.pins) if (!p.gone) { ctx.save(); ctx.translate(p.x, p.y); if (p.down) ctx.rotate(p.rot || 0.9); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(1.5, 3, PRR, PRR * (p.down ? 1.6 : 0.9), 0, 0, 7); ctx.fill(); if (p.down) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, PRR * 0.8, PRR * 1.7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.fillRect(-PRR * 0.8, -3, PRR * 1.6, 2.5); } else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, PRR, 0, 7); ctx.fill(); ctx.strokeStyle = '#e8536f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, PRR - 2.5, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-1.5, -1.5, 2.5, 0, 7); ctx.fill(); } ctx.restore(); }
    const b = g.ball, ci = A.cur;
    if (A.state === 'aim') { const a = A.aim, sx = g.sx[ci], sp = g.spin[ci]; ctx.strokeStyle = 'rgba(123,104,200,.55)'; ctx.setLineDash([5, 6]); ctx.lineWidth = 2; ctx.beginPath(); let x = sx, y = FOUL + 30, vx = Math.cos(a.ang) * (380 + a.pow * 420), vy = Math.sin(a.ang) * (380 + a.pow * 420); ctx.moveTo(x, y); for (let k = 0; k < 120 && y > PINY; k++) { const dt = 1 / 120; vx += sp * 85 * dt; x += vx * dt; y += vy * dt; if (k % 4 === 0) ctx.lineTo(x, y); } ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(53,45,92,.22)'; ctx.fillRect(W - 18, 300, 8, 160); ctx.fillStyle = '#f2c14e'; ctx.fillRect(W - 18, 460 - a.pow * 160, 8, a.pow * 160);
      ball(ctx, sx, FOUL + 30, ci);
      if (A.human()) { for (const [bx, v, l] of [[50, -1, '↶'], [W - 50, 1, '↷']]) { ctx.fillStyle = sp === v ? COLS[ci] : 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(bx, FOUL + 30, 24, 0, 7); ctx.fill(); text(ctx, l, bx, FOUL + 38, 22, sp === v ? '#fff' : COLS[ci], 'center', 900); } text(ctx, T('Xoáy', 'Spin'), 50, FOUL + 66, 10, '#655e85', 'center', 800); text(ctx, T('chạm làn = chỗ đứng', 'tap lane = position'), LC, FOUL + 66, 10, '#655e85', 'center', 800); } }
    if (b && !b.done) ball(ctx, b.x, b.y, ci, (t * 12) % 7);
    // bảng điểm
    for (const i of [0, 1]) { const y = 36 + i * 28, fs = frameScores(g.rolls[i]); let ri = 0; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(8, y, 98, 24); text(ctx, A.name(i), 12, y + 17, 11, COLS[i], 'left', 900);
      for (let f = 0; f < FR; f++) { const x = 8 + f * 0; } const lastRolls = g.rolls[i].slice(-3).join(' '); text(ctx, lastRolls, 102, y + 17, 11, '#655e85', 'right', 800);
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(W - 106, y, 98, 24); for (let f = 0; f < FR; f++) { const v = fs[f]; ctx.strokeStyle = 'rgba(53,45,92,.15)'; ctx.strokeRect(W - 106 + f * 19.6, y, 19.6, 24); text(ctx, v == null ? '' : String(v), W - 96 + f * 19.6, y + 17, v != null && v > 99 ? 9 : 11, f === g.fr[i].fi ? COLS[i] : '#352d5c', 'center', 900); } }
  }
});
function ball(ctx, x, y, i, rot = 0) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.arc(x + 2, y + 3, BR, 0, 7); ctx.fill(); const gr = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, BR); gr.addColorStop(0, i ? '#ffb3c6' : '#c4b7f0'); gr.addColorStop(1, COLS[i]); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, BR, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(53,45,92,.5)'; for (let k = 0; k < 3; k++) { const a = rot + k * 0.5; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5 - 2, 1.6, 0, 7); ctx.fill(); } }
