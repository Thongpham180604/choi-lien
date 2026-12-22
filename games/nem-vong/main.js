// Ném Vòng – tung vòng tre vào 9 cọc: cọc càng xa càng nhiều điểm, cọc vàng giữa cuối 5 điểm. 3 hiệp × 4 vòng, hiệp cuối cọc xa chạy qua lại!
import { turns, Hub, T, text, COLS } from './turns.js';
const W = 360, H = 600, OX = 180, ROUNDS = 3, PER = 4;
const PEGS = []; [[160, 1], [250, 2], [340, 3]].forEach(([z, v], r) => [-75, 0, 75].forEach((x, c) => PEGS.push({ x0: x, x, z, v: r === 2 && c === 1 ? 5 : v, row: r })));
const proj = (x, z, h = 0) => { const s = 300 / (z + 300); return [OX + x * s * 1.25, 130 + 420 * s - h * s, s]; };
function pegX(g, p, t) { return p.row === 2 && g.round === ROUNDS ? p.x0 + Math.sin(t * 1.3 + p.x0) * 34 : p.row === 1 && g.round === ROUNDS ? p.x0 + Math.sin(t * 0.9 + 1 + p.x0) * 18 : p.x0; }
const FT = (d) => 0.55 + d / 900;
function land(a) { const dev = a.ang + Math.PI / 2, dist = 90 + a.pow * 330; return [Math.sin(dev) * dist, Math.cos(dev) * dist, dist]; }
let G;
// Gợi ý ngắm dạng nhãn nổi phía trên vòng/túi (không đè lên vật ném như dòng chữ sát đáy cũ)
function aimTip(ctx, t, A, W, H) { if (A.state !== 'aim' || !A.human() || A.dragging || t % 6 >= 3) return; const hs = T('Kéo lùi để ngắm & lấy lực · thả tay (hoặc Space)', 'Pull back to aim & power · release (or Space)');
  ctx.font = '800 11px ' + FONTX; const hw = Math.min(W - 16, ctx.measureText(hs).width + 24), a = Math.min(1, (t % 6) * 3, (3 - t % 6) * 3); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(43,33,72,.8)'; ctx.beginPath(); ctx.roundRect(W / 2 - hw / 2, H - 96, hw, 24, 12); ctx.fill(); text(ctx, hs, W / 2, H - 80, 11, '#fff', 'center', 800); ctx.globalAlpha = 1; }
const FONTX = '"Be Vietnam Pro",system-ui,sans-serif';
turns({
  wide: 1200, center: true, /* [w20] màn hình rộng: bàn giữ ở giữa, hai bên nối dài nền */
  aimHint: false,
  W, H, aimMode: 'pull', pull: 140, angSpeed: 0.4,
  names: (i, mode) => (mode === 'duo' ? (i ? T('Hồng', 'Pink') : T('Tím', 'Purple')) : i ? T('Máy', 'CPU') : T('Bạn', 'You')),
  init: () => (G = { pts: [0, 0], round: 1, used: [0, 0], rings: [], fly: null, t: 0, wind: 0, five: [0, 0], rr: [0, 0] }),
  aim0: () => ({ ang: -Math.PI / 2, pow: 0.5 }),
  clamp(a) { a.ang = Math.max(-Math.PI / 2 - 0.45, Math.min(-Math.PI / 2 + 0.45, a.ang)); },
  score: (g) => g.pts,
  status: (g, A) => (A.state === 'ready' ? T('3 hiệp × 4 vòng', '3 rounds × 4 rings') : T('Hiệp ', 'Round ') + g.round + '/' + ROUNDS + (g.round === ROUNDS ? T(' · cọc chạy!', ' · moving pegs!') : '')),
  idle(dt, g) { g.t += dt; }, aimTick(dt, g) { g.t += dt; },
  fire(g, i, a) { const [x, z, d] = land(a); g.fly = { x, z, d, u: 0, T: FT(d), i, rot: 0 }; g.used[i]++; Hub.sound.tone(500, 0.06, 'sine', 0.05); },
  update(dt, g, A) { g.t += dt; const f = g.fly; if (!f) return true; if (f.bounce) { f.b += dt / 0.45; const u = Math.min(1, f.b); f.cx = f.bx0 + (f.bx1 - f.bx0) * u; f.cz = f.bz0 + (f.bz1 - f.bz0) * u; f.h = Math.sin(u * Math.PI) * 18; if (u >= 1) { g.rings.push({ x: f.cx, z: f.cz, i: f.i, on: null }); g.fly = null; return true; } return false; }
    f.u += dt / f.T; const u = Math.min(1, f.u); f.cx = f.x * u; f.cz = f.z * u; f.h = Math.sin(u * Math.PI) * (80 + f.d * 0.25); f.rot += dt * 9;
    if (u >= 1) { let best = null, bd = 1e9; for (const p of PEGS) { const px = pegX(g, p, g.t), d = Math.hypot(px - f.x, p.z - f.z); if (d < bd) { bd = d; best = p; } }
      if (bd < 11 || (bd < 17 && Math.random() < 0.5)) { const on = PEGS.indexOf(best); g.rings.push({ x: pegX(g, best, g.t), z: best.z, i: f.i, on, stack: g.rings.filter((r) => r.on === on).length }); g.fly = null; g.hit = best; const [sx, sy] = proj(pegX(g, best, g.t), best.z, 30); A.P.burst(sx, sy, best.v >= 5 ? '#f2c14e' : COLS[f.i], best.v * 5, 100, 0); Hub.sound.tone(500 + best.v * 120, 0.15, 'sine', 0.1); return true; }
      if (bd < 30) { f.bounce = true; f.b = 0; f.bx0 = f.x; f.bz0 = f.z; const ang = Math.random() * 6.28; f.bx1 = f.x + Math.cos(ang) * 30; f.bz1 = f.z + Math.sin(ang) * 30; Hub.sound.tone(900, 0.04, 'square', 0.05); g.hit = null; return false; }
      g.rings.push({ x: f.x, z: f.z, i: f.i, on: null }); g.fly = null; g.hit = null; Hub.sound.tone(160, 0.08, 'triangle', 0.06); return true; }
    return false; },
  settle(g, i, A) { const humanT = !A.cpu() || i === 0; const h = g.hit; g.hit = null; if (h) { g.pts[i] += h.v; g.rr[i] += h.v; if (h.v >= 5) g.five[i]++; if (humanT) { if (h.v >= 5) Hub.unlock('gold'); if (g.round === ROUNDS && h.row === 2) Hub.unlock('moving'); } }
    if (g.used[0] + g.used[1] < PER * 2) { const nx = g.used[1 - i] < PER ? 1 - i : i; return A.next(nx, h ? '+' + h.v : '', ''); }
    if (humanT && g.rr[A.cpu() ? 0 : i] >= 12) Hub.unlock('round');
    if (g.round >= ROUNDS && g.pts[0] !== g.pts[1]) return A.end(g.pts[0] > g.pts[1] ? 0 : 1, [g.pts.join(' – ')]); if (g.round >= ROUNDS + 2) return A.end(-1, [g.pts.join(' – ')]);
    g.round++; g.used = [0, 0]; g.rings = []; g.rr = [0, 0]; A.next(g.round % 2 ? 0 : 1, (h ? '+' + h.v + ' · ' : '') + T('Hiệp ', 'Round ') + Math.min(g.round, ROUNDS + 2), g.round === ROUNDS ? T('Cọc xa bắt đầu chạy qua lại!', 'The far pegs start moving!') : g.round > ROUNDS ? T('Hiệp phụ!', 'Extra round!') : ''); },
  ai(g, i, A) { const k = Math.max(0.12, 1.5 - A.lv * 0.135), sa = 0.05 * k, sp = 0.06 * k; let best = null, bv = -1;
    for (const p of PEGS) { if (g.rings.some((r) => r.on === PEGS.indexOf(p) && r.stack >= 2)) continue; let x = pegX(g, p, g.t + 0.95), z = p.z; for (let it = 0; it < 3; it++) { const d = Math.hypot(x, z); x = pegX(g, p, g.t + 0.95 + FT(d)); }
      const d = Math.hypot(x, z), dev = Math.atan2(x, z), pow = (d - 90) / 330; const sx = sa * d, sz = sp * 330, pr = 1 - Math.exp(-(13 * 13) / (2 * (sx * sx + sz * sz) + 1)); const v = p.v * pr; if (v > bv) { bv = v; best = { ang: dev - Math.PI / 2, pow }; } }
    return best; },
  aiErr: () => ({ ang: 0.05, pow: 0.06 }),
  onEnd(w, mode) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 0) Hub.unlock('win'); },
  draw(ctx, g, t, A) { this.drawBody(ctx, g, t, A); aimTip(ctx, t, A, W, H); },
  drawBody(ctx, g, t, A) {
    const sky = ctx.createLinearGradient(0, 0, 0, 330); sky.addColorStop(0, '#cfe8ff'); sky.addColorStop(1, '#f4e9ff'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // lều hội chợ sọc + dây cờ đuôi nheo đung đưa
    for (let k = 0; k < 6; k++) { const x0 = k * 64 - 6, c1 = ['#e8536f', '#7b68c8', '#f29c3c', '#3fb47a', '#4a8fe0', '#e8536f'][k]; ctx.fillStyle = '#fff6e8'; ctx.fillRect(x0 + 6, 150, 52, 22); ctx.fillStyle = c1; ctx.globalAlpha = 0.75; for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.moveTo(x0 + 32, 118); ctx.lineTo(x0 + 6 + j * 13, 152); ctx.lineTo(x0 + 12.5 + j * 13, 152); ctx.fill(); } ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x0 + 32, 117, 2.5, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(53,45,92,.25)'; ctx.fillRect(x0 + 26, 158, 12, 14); }
    ctx.strokeStyle = 'rgba(53,45,92,.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = 0; x <= W; x += 6) { const y = 82 + Math.pow((x - W / 2) / (W / 2), 2) * -16 + 16; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
    for (let k = 0; k < 14; k++) { const x = 8 + k * 26.5, y = 82 + Math.pow((x - W / 2) / (W / 2), 2) * -16 + 16, sw = Math.sin(t * 2 + k) * 2; ctx.fillStyle = ['#e8536f', '#f2c14e', '#5ad8d0', '#7b68c8'][k % 4]; ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.lineTo(x + sw, y + 14); ctx.fill(); }
    const gr = ctx.createLinearGradient(0, 190, 0, H); gr.addColorStop(0, '#9fd49a'); gr.addColorStop(1, '#c9ebb4'); ctx.fillStyle = gr; ctx.beginPath(); const [l0x, l0y] = proj(-150, 420), [r0x] = proj(150, 420), [l1x, l1y] = proj(-150, -60), [r1x] = proj(150, -60); ctx.moveTo(0, l0y); ctx.lineTo(W, l0y); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = '#f6ead2'; ctx.beginPath(); ctx.moveTo(l0x, l0y); ctx.lineTo(r0x, l0y); ctx.lineTo(r1x, l1y); ctx.lineTo(l1x, l1y); ctx.fill();
    const items = PEGS.map((p, k) => ({ z: p.z, f: () => { const x = pegX(g, p, g.t), [sx, sy, s] = proj(x, p.z); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(sx, sy, 10 * s, 4 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = p.v >= 5 ? '#e8a93a' : '#b88a5a'; ctx.fillRect(sx - 5 * s, sy - 88 * s, 10 * s, 88 * s); ctx.fillStyle = p.v >= 5 ? "#f2c14e" : "#fff"; ctx.beginPath(); ctx.arc(sx, sy - 88 * s, 8 * s, 0, 7); ctx.fill(); text(ctx, String(p.v), sx, sy - 102 * s, 15 * s + 3, p.v >= 5 ? '#c98a00' : '#352d5c', 'center', 900);
      for (const r of g.rings) if (r.on === k) { const [rx, ry, rs] = proj(x, p.z, 10 + r.stack * 9); ring(ctx, rx, ry, rs, r.i, 0); } } }));
    for (const r of g.rings) if (r.on == null) items.push({ z: r.z, f: () => { const [rx, ry, rs] = proj(r.x, r.z); ring(ctx, rx, ry, rs, r.i, 0); } });
    if (g.fly) { const f = g.fly; items.push({ z: f.cz - 0.01, f: () => { const [gx, gy, gs] = proj(f.cx, f.cz); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(gx, gy, 20 * gs, 7 * gs, 0, 0, 7); ctx.fill(); const [rx, ry, rs] = proj(f.cx, f.cz, f.h); ring(ctx, rx, ry, rs, f.i, f.rot); } }); }
    items.sort((a, b) => b.z - a.z).forEach((o) => o.f());
    if (A.state === 'aim') { const [x, z] = land(A.aim), [sx, sy, s] = proj(x, z); ctx.strokeStyle = COLS[A.cur]; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.ellipse(sx, sy, 20 * s, 7 * s, 0, 0, 7); ctx.stroke(); const [ox, oy] = proj(0, -20); ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo((ox + sx) / 2, Math.min(oy, sy) - 90, sx, sy); ctx.stroke(); ctx.globalAlpha = 1; ctx.setLineDash([]); ring(ctx, ox, oy, 1.1, A.cur, Math.sin(t * 3) * 0.2); }
    for (const i of [0, 1]) for (let k = 0; k < PER; k++) { ctx.globalAlpha = k < PER - g.used[i] ? 1 : 0.2; ctx.strokeStyle = COLS[i]; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(i ? W - 20 - k * 16 : 20 + k * 16, 46, 6, 4, 0, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1;
  }
});
function ring(ctx, x, y, s, i, rot) { ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.36 + Math.abs(Math.sin(rot)) * 0.5); ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.arc(1, 3, 24 * s, 0, 7); ctx.stroke(); ctx.strokeStyle = COLS[i]; ctx.beginPath(); ctx.arc(0, 0, 24 * s, 0, 7); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.arc(0, -1, 24 * s, 3.6, 5.6); ctx.stroke(); ctx.restore(); }
