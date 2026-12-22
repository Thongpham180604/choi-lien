import { run, T, rr, shade, rgba, txt, ball } from './duo.js';
import { WW, WH, BR, PX, PT, BW, BH, ARENAS, NAMES, newRound, step, result, ai, setLang, padLen } from './logic.js';
const H = window.Hub; setLang(H.lang());
const COL = ['#4dd2ff', '#ff6b6b'];
const TAU = Math.PI * 2;
document.documentElement.style.setProperty('--dm-acc', '#ff6b6b'); document.documentElement.style.setProperty('--dm-acc2', '#ffd166');
const THEME = { wall: ['#1c2245', '#0b0f24'], check: ['#24183e', '#0f0a1e'], fort: ['#2a2230', '#120e16'], shift: ['#0f2c36', '#061419'], diamond: ['#2c1a32', '#13081a'], maze: ['#1a2a24', '#08130f'] };
const PCOL = { wide: '#7cf2c8', multi: '#ffd166', laser: '#ff6b9a', slow: '#8ab4ff', shrink: '#c79bff', fire: '#ff8a3d', guard: '#5affb4' };
const PICO = { wide: '⟷', multi: '⁘', laser: '⚡', slow: '◷', shrink: '↘', fire: '✹', guard: '▮' };

// w21: lớp trang trí tĩnh được cache (lưới lục giác, sao mờ, vòng tâm, bảng mạch neon) – không tốn FPS
const DECO = {};
function decoFor(id) {
  if (DECO[id]) return DECO[id];
  const K = 0.6, w = WW - 40, h = WH - 60, cv = document.createElement('canvas'); cv.width = Math.round(w * K); cv.height = Math.round(h * K);
  const c = cv.getContext('2d'); c.scale(K, K);
  let sd = id.length * 97 + 13; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  c.save(); rr(c, 0, 0, w, h, 24); c.clip();
  // lưới lục giác
  c.strokeStyle = 'rgba(255,255,255,.055)'; c.lineWidth = 2; const r = 34, dx = r * 1.732;
  c.beginPath(); for (let y = 0, row = 0; y < h + r; y += r * 1.5, row++) for (let x = (row % 2) * dx / 2; x < w + dx; x += dx) { for (let k = 0; k < 6; k++) { const an = Math.PI / 6 + k * Math.PI / 3, px = x + Math.cos(an) * r, py = y + Math.sin(an) * r; k ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); } c.stroke();
  // các ô lục giác phát sáng nhẹ
  for (let k = 0; k < 26; k++) { const x = R() * w, y = R() * h, gr = c.createRadialGradient(x, y, 0, x, y, 46); gr.addColorStop(0, 'rgba(255,255,255,' + (0.03 + R() * 0.05) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(x - 46, y - 46, 92, 92); }
  // đường mạch neon
  for (let k = 0; k < 14; k++) { const i = k % 2, col = COL[i]; let x = i ? w - 10 - R() * 200 : 10 + R() * 200, y = 40 + R() * (h - 80); c.strokeStyle = rgba(col, 0.16); c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); for (let s2 = 0; s2 < 4; s2++) { if (s2 % 2) y += (R() - 0.5) * 140; else x += (i ? -1 : 1) * (40 + R() * 90); c.lineTo(x, y); } c.stroke(); c.fillStyle = rgba(col, 0.35); c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); }
  // vòng tâm & vạch giữa
  c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 4; c.setLineDash([18, 16]); c.beginPath(); c.moveTo(w / 2, 10); c.lineTo(w / 2, h - 10); c.stroke(); c.setLineDash([]);
  c.beginPath(); c.arc(w / 2, h / 2, 120, 0, TAU); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(w / 2, h / 2, 150, 0, TAU); c.stroke();
  // sao bụi
  for (let k = 0; k < 120; k++) { c.fillStyle = 'rgba(255,255,255,' + (0.06 + R() * 0.22) + ')'; c.fillRect(R() * w, R() * h, 2, 2); }
  // viền trong (vignette)
  const vg = c.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = vg; c.fillRect(0, 0, w, h);
  c.restore();
  return (DECO[id] = cv);
}
function drawField(c, S, a, t, view) {
  const th = THEME[a.id];
  const g = c.createRadialGradient(800, 450, 60, 800, 450, 950); g.addColorStop(0, th[0]); g.addColorStop(1, th[1]);
  c.fillStyle = g; rr(c, 20, 30, WW - 40, WH - 60, 24); c.fill();
  for (const i of [0, 1]) { const gr = c.createLinearGradient(i ? WW : 0, 0, i ? WW - 520 : 520, 0); gr.addColorStop(0, rgba(COL[i], 0.2)); gr.addColorStop(1, rgba(COL[i], 0)); c.fillStyle = gr; c.fillRect(i ? WW - 520 : 20, 40, 500, WH - 80); }
  c.drawImage(decoFor(a.id), 20, 30, WW - 40, WH - 60);
  // ray trên/dưới
  for (const y of [40, WH - 40]) { const gg = c.createLinearGradient(0, y - 8, 0, y + 8); gg.addColorStop(0, '#59607a'); gg.addColorStop(0.5, '#dfe5f2'); gg.addColorStop(1, '#59607a'); c.fillStyle = gg; c.fillRect(20, y - 6, WW - 40, 12); }
  // vạch khung thành
  for (const i of [0, 1]) { const x = i ? WW - 22 : 22; c.fillStyle = rgba(COL[i], 0.5 + 0.2 * Math.sin(t * 3)); c.fillRect(x - 3, 46, 6, WH - 92); }
  // tỉ số
  for (const i of [0, 1]) { c.save(); c.translate(i ? WW * 0.78 : WW * 0.22, 450); c.rotate(-(view ? view.rot : 0)); txt(c, String(S.goals[i]), 0, 0, 220, rgba(COL[i], 0.08), 'center', 900); c.restore(); }
}
function drawBrick(c, q, t) {
  const x = q.x + 2, y = q.y + q.off + 2, w = BW - 4, h = BH - 4;
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, x + 3, y + 4, w, h, 7); c.fill();
  let col;
  if (q.k === 'steel') { const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#c9d0de'); g.addColorStop(0.5, '#8b94a8'); g.addColorStop(1, '#5d6578'); c.fillStyle = g; rr(c, x, y, w, h, 6); c.fill(); c.fillStyle = '#4a5162'; for (const [u, v] of [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]]) { c.beginPath(); c.arc(x + u, y + v, 2.6, 0, TAU); c.fill(); } c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 4, y + h - 10); c.lineTo(x + w - 10, y + 4); c.stroke(); }
  else {
    col = q.k === 'gift' ? '#ffcc4d' : q.k === 'bomb' ? '#d9453b' : 'hsl(' + q.hue + ',78%,' + (q.k === 'hard' ? 46 : 60) + '%)';
    const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, q.k === 'gift' ? '#fff0b0' : q.k === 'bomb' ? '#ff7a6b' : 'hsl(' + q.hue + ',90%,' + (q.k === 'hard' ? 62 : 76) + '%)'); g.addColorStop(1, col);
    c.fillStyle = g; rr(c, x, y, w, h, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, x + 4, y + 3, w - 8, 6, 3); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, x + 4, y + h - 8, w - 8, 5, 3); c.fill();
    if (q.k === 'hard') { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; rr(c, x + 3, y + 3, w - 6, h - 6, 6); c.stroke(); if (q.hp === 1) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 8, y + 10); c.lineTo(x + 20, y + 30); c.lineTo(x + 14, y + 44); c.lineTo(x + 30, y + 60); c.stroke(); } }
    if (q.k === 'gift') { const p = 0.5 + 0.5 * Math.sin(t * 5 + q.c); c.fillStyle = rgba('#ffffff', 0.25 + p * 0.3); rr(c, x, y, w, h, 7); c.fill(); c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(-ROT); txt(c, '?', 0, 2, 30, '#8a5a00', 'center', 900); c.restore(); }
    if (q.k === 'bomb') { ball(c, x + w / 2, y + h / 2 + 4, 13, '#2b2b3a'); c.strokeStyle = '#d8c690'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + w / 2 + 6, y + h / 2 - 6); c.quadraticCurveTo(x + w / 2 + 12, y + h / 2 - 18, x + w / 2 + 4, y + h / 2 - 22); c.stroke(); c.fillStyle = Math.floor(t * 8) % 2 ? '#ffd166' : '#ff6b3d'; c.beginPath(); c.arc(x + w / 2 + 4, y + h / 2 - 23, 3.5, 0, TAU); c.fill(); }
  }
  if (q.flash > 0) { c.fillStyle = 'rgba(255,255,255,' + q.flash * 4 + ')'; rr(c, x, y, w, h, 7); c.fill(); }
}
function drawPaddle(c, p, t) {
  const x = PX[p.i], L = padLen(p), col = COL[p.i], y = p.y - L / 2;
  if (p.guard > 0) { const gx = p.i ? WW - 30 : 30; c.strokeStyle = rgba('#5affb4', 0.35); c.lineWidth = 16; c.beginPath(); c.moveTo(gx, 50); c.lineTo(gx, WH - 50); c.stroke(); c.strokeStyle = '#5affb4'; c.lineWidth = 5; c.stroke(); }
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, x - PT / 2 + 5, y + 7, PT, L, PT / 2); c.fill();
  const g = c.createLinearGradient(x - PT / 2, 0, x + PT / 2, 0); g.addColorStop(0, shade(col, -0.25)); g.addColorStop(0.45, shade(col, 0.45)); g.addColorStop(1, shade(col, -0.3));
  c.fillStyle = g; rr(c, x - PT / 2, y, PT, L, PT / 2); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; rr(c, x - 4, y + 10, 5, L - 20, 3); c.fill();
  c.fillStyle = shade(col, -0.45); for (const e of [y + 4, y + L - 18]) { rr(c, x - PT / 2 - 3, e, PT + 6, 14, 6); c.fill(); }
  if (p.laser > 0) { c.fillStyle = '#ff6b9a'; const d = p.i ? -1 : 1; for (const e of [y + 14, y + L - 14]) { rr(c, d > 0 ? x + 6 : x - 30, e - 5, 24, 10, 4); c.fill(); } }
  if (p.stun > 0) { for (let k = 0; k < 4; k++) { const a = t * 9 + k * TAU / 4; c.fillStyle = '#ffd166'; c.beginPath(); c.arc(x + Math.cos(a) * 26, p.y + Math.sin(a) * 26, 4, 0, TAU); c.fill(); } }
}
function drawWorld(c, S, t, view) {
  const a = S.a; ROT = view ? view.rot : 0;
  drawField(c, S, a, t, view);
  for (const q of S.br) { q.flash = Math.max(0, q.flash - 1 / 60); if (q.hp > 0) drawBrick(c, q, t); }
  for (const s of S.shots) { c.strokeStyle = rgba('#ff6b9a', 0.4); c.lineWidth = 10; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - Math.sign(s.vx) * 40, s.y); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke(); }
  for (const cp of S.caps) { const col = PCOL[cp.k]; c.save(); c.translate(cp.x, cp.y); c.rotate(Math.sin(cp.t * 6) * 0.2); c.fillStyle = 'rgba(0,0,0,.3)'; rr(c, -26, -14, 56, 32, 16); c.fill(); const g = c.createLinearGradient(0, -16, 0, 16); g.addColorStop(0, shade(col, 0.5)); g.addColorStop(1, shade(col, -0.2)); c.fillStyle = g; rr(c, -28, -16, 56, 32, 16); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); c.rotate(-(view ? view.rot : 0)); txt(c, PICO[cp.k], 0, 1, 20, '#1b1430', 'center', 900); c.restore(); }
  for (const p of S.pad) drawPaddle(c, p, t);
  for (const b of S.balls) {
    const col = b.fire > 0 ? '#ff8a3d' : COL[b.owner] || '#fff', tr = b.trail;
    for (let k = 0; k < tr.length; k += 2) { const q = k / tr.length; c.fillStyle = rgba(col, q * 0.5); c.beginPath(); c.arc(tr[k], tr[k + 1], BR * (0.3 + q * 0.7), 0, TAU); c.fill(); }
    c.fillStyle = rgba(col, 0.3); c.beginPath(); c.arc(b.x, b.y, BR + 8, 0, TAU); c.fill();
    ball(c, b.x, b.y, BR, b.fire > 0 ? '#ffb070' : '#f4f6ff', 0.7);
  }
  if (S.slow > 0) { c.fillStyle = 'rgba(138,180,255,.07)'; c.fillRect(20, 40, WW - 40, WH - 80); }
}
let idleS = null, ROT = 0;
run({
  world: { w: WW, h: WH }, orient: 'rotate', p1Side: 'left', colors: COL, bg: '#070814',
  drawBack: (c, W, Hh) => { const g = c.createLinearGradient(0, 0, W, Hh); g.addColorStop(0, '#0d1230'); g.addColorStop(1, '#1a0b1e'); c.fillStyle = g; c.fillRect(0, 0, W, Hh); },
  tag: ['Đập bóng phá tường gạch, xuyên qua và ghi bàn vào khung đối thủ!', 'Smash through the brick wall and score past your rival!'],
  hintKeys: ['P1: W S di chuyển · Space bắn/phát bóng  |  P2: ↑ ↓ · Enter', 'P1: W S move · Space fire/serve  |  P2: ↑ ↓ · Enter'],
  hintTouch: ['Kéo ngón tay để di thanh đỡ · nút ⚡ phát bóng / bắn laze', 'Drag to move your paddle · ⚡ to serve / fire lasers'],
  hintDuo: ['Đặt máy giữa hai người – mỗi người kéo ở nửa màn hình phía mình', 'Lay the device between you – each drags in their own half'],
  controls: { track: true, buttons: [{ id: 'a', icon: '⚡', vi: 'Bắn', en: 'Fire' }] },
  btnReady: (S, p) => (S.pad[p].laser > 0 ? 1 - S.pad[p].cool / 0.32 : 1),
  arenas: ARENAS,
  options: [
    { id: 'goals', vi: 'Bàn thắng mỗi hiệp', en: 'Goals per round', def: 3, choices: [{ v: 3, vi: '3 bàn', en: '3 goals' }, { v: 5, vi: '5 bàn', en: '5 goals' }] },
    { id: 'items', vi: 'Quà trong gạch', en: 'Power-ups', def: 1, choices: [{ v: 1, vi: 'Bật', en: 'On' }, { v: 0, vi: 'Tắt', en: 'Off' }] }
  ],
  newRound: (m) => { m.seed = m.seed || Math.floor(Math.random() * 1e9); return newRound(m); },
  step, result, ai,
  roundHint: (m) => T('Thắng ', 'First to ') + m.cfg.first + T(' hiệp · mỗi hiệp ', ' rounds · ') + (m.cfg.opt.goals || 3) + T(' bàn', ' goals each'),
  roundMsg: (S) => S.goals.join(' – '),
  onMatchEnd: (m, r) => { const s = m.stats; if ((s.bricks0 || 0) >= 40) r.ach('breaker'); if ((s.stun0 || 0) >= 3) r.ach('sniper'); if ((s.bomb0 || 0) >= 3) r.ach('boom'); },
  draw: (c, S, t, m, v) => drawWorld(c, S, t, v),
  drawIdle: (c, t, cfg) => { if (!idleS || idleS.a !== ARENAS[cfg.arena]) idleS = newRound({ cfg: { arena: cfg.arena, opt: {} }, round: 1, seed: 1 }); idleS.t = t; drawWorld(c, idleS, t, null); },
  drawHud: (c, S, W, Hh, y, m) => { // biểu tượng quà đang có (online: khách thấy phía mình bên trái)
    for (const p of S.pad) { const ks = ['wide', 'laser', 'shrink', 'guard'].filter((k) => p[k] > 0); if (S.slow > 0) ks.push('slow'); const rt = p.i ^ (m && m.flip ? 1 : 0); let x = rt ? W - 40 : 70; for (const k of ks) { c.fillStyle = PCOL[k]; rr(c, x - 15, y + 30, 30, 22, 11); c.fill(); txt(c, PICO[k], x, y + 42, 13, '#1b1430', 'center', 900); x += rt ? -36 : 36; } }
  },
  thumb: (c, w, h, i) => { c.save(); c.scale(w / WW, h / WH); const S = newRound({ cfg: { arena: i, opt: {} }, round: 1, seed: 1 }); drawWorld(c, S, 0, null); c.restore(); }
});
void NAMES;
