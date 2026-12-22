// Thỏ và Chó – ba chú chó săn (không được lùi) phải dồn chú thỏ vào thế hết đường. Thỏ thoát qua phía sau đàn chó là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { dot, ring } from './grid.js';
import { baked, vignette } from './kit.js';
const MEADOW = baked(360, 348, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#eef8e8'); g.addColorStop(1, '#cfe9c4'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  let sd = 5; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); c.strokeStyle = 'rgba(90,150,80,.35)'; c.lineWidth = 1; for (let i = 0; i < 140; i++) { const x = rnd() * W, y = 60 + rnd() * (H - 60); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1.5, y - 4); c.moveTo(x + 2, y); c.lineTo(x + 3, y - 3.5); c.stroke(); }
  for (let i = 0; i < 18; i++) { const x = rnd() * W, y = 70 + rnd() * (H - 80); c.fillStyle = ['#f6a6c5', '#fff', '#f2c14e'][i % 3]; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.256) * 2.4, y + Math.sin(k * 1.256) * 2.4, 1.6, 0, 7); c.fill(); } c.fillStyle = '#f29c3c'; c.beginPath(); c.arc(x, y, 1.2, 0, 7); c.fill(); }
  c.strokeStyle = '#b08a5a'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); ADJ.forEach((l, i) => l.forEach((j) => { if (j > i) { const [a, b] = pos(i), [x, y] = pos(j); c.moveTo(a, b + 2); c.lineTo(x, y + 2); } })); c.stroke(); c.strokeStyle = '#e8d2a6'; c.lineWidth = 5; c.beginPath(); ADJ.forEach((l, i) => l.forEach((j) => { if (j > i) { const [a, b] = pos(i), [x, y] = pos(j); c.moveTo(a, b); c.lineTo(x, y); } })); c.stroke();
  PTS.forEach((p, i) => { const [x, y] = pos(i); c.fillStyle = 'rgba(53,45,92,.18)'; c.beginPath(); c.ellipse(x, y + 4, 23, 20, 0, 0, 7); c.fill(); const sg = c.createRadialGradient(x - 6, y - 8, 2, x, y, 23); sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#e4ddd0'); c.fillStyle = sg; c.beginPath(); c.arc(x, y, 22, 0, 7); c.fill(); c.strokeStyle = '#c9b48e'; c.lineWidth = 2; c.stroke(); }); vignette(c, W, H, 0.18, '40,70,40'); });
const lerpPos = (i, ui, t, who) => { const A = ui.anim; if (A && A.b === i && A.who === who) { if (A.t0 == null) A.t0 = t; const k = Math.min(1, (t - A.t0) / 0.24); if (k >= 1) { ui.anim = null; return [...pos(i), 0]; } const [x0, y0] = pos(A.a), [x1, y1] = pos(A.b), e = k * (2 - k); return [x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, Math.sin(k * Math.PI) * 14]; } return [...pos(i), 0]; };
const PTS = [[0, 1], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2], [3, 0], [3, 1], [3, 2], [4, 1]];
const W = 360, SX = 74, SY = 84, OX = W / 2 - 2 * SX, OY = 110, H = OY + 2 * SY + 70;
const id = (x, y) => PTS.findIndex((p) => p[0] === x && p[1] === y);
const ADJ = PTS.map(() => []);
const link = (a, b) => { if (a >= 0 && b >= 0) { ADJ[a].push(b); ADJ[b].push(a); } };
PTS.forEach(([x, y], i) => { link(i, id(x + 1, y)); link(i, id(x, y + 1)); });
for (const [a, b] of [[[0, 1], [1, 0]], [[0, 1], [1, 2]], [[4, 1], [3, 0]], [[4, 1], [3, 2]], [[2, 1], [1, 0]], [[2, 1], [3, 0]], [[2, 1], [1, 2]], [[2, 1], [3, 2]]]) link(id(...a), id(...b));
const occ = (s, j) => j === s.r || s.h.includes(j);
function moves(s) { const o = [];
  if (s.p === 1) s.h.forEach((i, k) => { for (const j of ADJ[i]) if (!occ(s, j) && PTS[j][0] >= PTS[i][0]) o.push([i, j]); });
  else for (const j of ADJ[s.r]) if (!occ(s, j)) o.push([s.r, j]);
  return o; }
function play(s, [a, b]) { if (s.p === 1) { const h = s.h.map((v) => (v === a ? b : v)); const vert = PTS[a][0] === PTS[b][0]; return { h, r: s.r, p: 2, stall: vert ? s.stall + 1 : 0, n: s.n + 1 }; } return { h: s.h, r: b, p: 1, stall: s.stall, n: s.n + 1 }; }
function winner(s) { const rx = PTS[s.r][0]; if (rx < Math.min(...s.h.map((i) => PTS[i][0]))) return 2; if (s.stall >= 10) return 2; if (!moves(s).length) return s.p === 2 ? 1 : 2; return s.n >= 160 ? 2 : 0; }
const pos = (i) => [OX + PTS[i][0] * SX, OY + PTS[i][1] * SY];
function dog(ctx, x, y, t, k) { const b = Math.sin(t * 4 + k) * 1.5; ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(x, y + 17, 18, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c98a52'; ctx.beginPath(); ctx.arc(x, y + b, 18, 0, 7); ctx.fill(); ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.ellipse(x - 15, y - 2 + b, 6, 12, 0.3, 0, 7); ctx.ellipse(x + 15, y - 2 + b, 6, 12, -0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#f3dcc0'; ctx.beginPath(); ctx.ellipse(x, y + 7 + b, 9, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - 6, y - 3 + b, 2.3, 0, 7); ctx.arc(x + 6, y - 3 + b, 2.3, 0, 7); ctx.arc(x, y + 4 + b, 3, 0, 7); ctx.fill(); }
function hare(ctx, x, y, t) { const b = Math.abs(Math.sin(t * 5)) * -3; ctx.fillStyle = 'rgba(53,45,92,.15)'; ctx.beginPath(); ctx.ellipse(x, y + 17, 16, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e2d8f2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x - 6, y - 20 + b, 5, 13, -0.15, 0, 7); ctx.ellipse(x + 6, y - 20 + b, 5, 13, 0.15, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y + b, 16, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f6a6c5'; ctx.beginPath(); ctx.ellipse(x - 6, y - 20 + b, 2, 8, -0.15, 0, 7); ctx.ellipse(x + 6, y - 20 + b, 2, 8, 0.15, 0, 7); ctx.fill(); ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.arc(x - 5, y - 2 + b, 2.2, 0, 7); ctx.arc(x + 5, y - 2 + b, 2.2, 0, 7); ctx.fill(); ctx.fillStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x, y + 4 + b, 2, 0, 7); ctx.fill(); }
boardGame({
  W, H, ai: { easy: [250, 300], hard: [1200, 8000] }, maxDepth: 60,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Chó săn', 'Hounds') : T('Thỏ', 'Hare')) : p === 1 ? T('Bạn (Chó săn)', 'You (Hounds)') : T('Máy (Thỏ)', 'CPU (Hare)')),
  init() { return { h: [id(0, 1), id(1, 0), id(1, 2)], r: id(4, 1), p: 1, stall: 0, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => (s.stall ? T('Đi dọc liên tiếp ', 'Vertical streak ') + s.stall + '/10' : ''),
  click(x, y, s, ui) { let c = -1; PTS.forEach((p, i) => { const [a, b] = pos(i); if (Math.hypot(x - a, y - b) < 32) c = i; }); if (c < 0) { ui.sel = null; return null; }
    if (s.p === 2) return [s.r, c];
    if (s.h.includes(c)) { ui.sel = ui.sel === c ? null : c; return null; }
    if (ui.sel == null) { const from = s.h.filter((i) => ADJ[i].includes(c) && PTS[c][0] >= PTS[i][0]); if (from.length === 1) return [from[0], c]; return null; }
    return [ui.sel, c]; },
  hoverAt(x, y) { let c = null; PTS.forEach((p, i) => { const [a, b] = pos(i); if (Math.hypot(x - a, y - b) < 32) c = i; }); return c; },
  onMove(m, a, b, ui, P, by) { Hub.sound.tone(by === 1 ? 420 : 700, 0.06, 'triangle', 0.1); ui.anim = { a: m[0], b: m[1], who: a && a.p ? a.p : by, t0: null }; const [x, y] = pos(m[1]); setTimeout(() => { P.ring(x, y, a && a.p === 2 ? '#e8536f' : '#c98a52', 30, 0.4); P.burst(x, y + 14, '#cbb48a', 5, 60, 200); }, 230); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 16) Hub.unlock('fast'); } },
  draw(ctx, s, ui, t) {
    MEADOW(ctx);
    text(ctx, T('Chó săn: dồn thỏ hết đường (không được lùi)', 'Hounds: trap the hare (no moving back)'), W / 2, 26, 12, '#3d6b50', 'center', 800);
    text(ctx, T('Thỏ: lẻn ra sau lưng đàn chó để thoát', 'Hare: slip behind the hounds to escape'), W / 2, 46, 12, '#3d6b50', 'center', 800);
    if (ui.hover != null && PTS[ui.hover]) { const [x, y] = pos(ui.hover); ctx.fillStyle = 'rgba(122,200,140,.35)'; ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.fill(); }
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1, ms = moves(s);
    if (human) for (const m of ms) if (s.p === 2 || ui.sel == null || m[0] === ui.sel) { const [x, y] = pos(m[1]); dot(ctx, x, y, 7, s.p === 1 ? '#c98a52' : '#e8536f'); }
    s.h.forEach((i, k) => { const [x, y, hp] = lerpPos(i, ui, t, 1); if (hp) { ctx.fillStyle = 'rgba(53,45,92,.12)'; ctx.beginPath(); ctx.ellipse(x, y + 17, 16, 5, 0, 0, 7); ctx.fill(); } dog(ctx, x, y - hp, t, k); });
    { const [x, y, hp] = lerpPos(s.r, ui, t, 2); hare(ctx, x, y - hp, t); }
    if (ui.sel != null && s.p === 1) { const [x, y] = pos(ui.sel); ring(ctx, x, y, 26); }
  }
});
