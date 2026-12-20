// Rắn và Thang – trò cá cược may rủi kinh điển: tung xúc xắc, leo thang vọt lên, gặp rắn trượt xuống. Ai về ô 100 trước thắng. Chơi 2–4 người.
import { boardGame, Hub, T, text } from './board.js';
import { die, button, inRect } from './grid.js';
import { baked } from './kit.js';
const W = 360, CS = 34, OX = (W - 10 * CS) / 2, OY = 40, H = OY + 10 * CS + 110, ROLL = [W / 2 - 70, OY + 10 * CS + 50, 140, 46];
const JUMP = { 3: 22, 8: 30, 17: 4, 20: 41, 28: 84, 33: 13, 39: 58, 50: 67, 54: 34, 62: 19, 64: 60, 71: 91, 77: 98, 87: 24, 93: 73, 95: 75, 99: 78 };
const PC = ['#7b68c8', '#e8536f', '#3fb47a', '#f2c14e'];
const cell = (n) => { const r = Math.floor((n - 1) / 10), c = (n - 1) % 10, col = r % 2 ? 9 - c : c; return [OX + col * CS + CS / 2, OY + (9 - r) * CS + CS / 2]; };
// Bàn cờ dựng sẵn: ô màu pastel có bóng, số ô, thang gỗ có bóng đổ, rắn thân vằn thuôn dần có đầu, ô đích cờ ca-rô
const SN = ['#3fb47a', '#e8862a', '#7b68c8', '#e8536f', '#2fa3b8'];
const BOARD = baked(W, OY + 10 * CS + 8, (ctx) => {
  const bg = ctx.createLinearGradient(0, 0, 0, OY + 10 * CS + 8); bg.addColorStop(0, '#fff8ea'); bg.addColorStop(1, '#f6ecd8'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, OY + 10 * CS + 8);
  ctx.fillStyle = 'rgba(90,60,30,.18)'; ctx.beginPath(); ctx.roundRect(OX - 3, OY + 2, 10 * CS + 8, 10 * CS + 6, 10); ctx.fill(); ctx.fillStyle = '#b98a5a'; ctx.beginPath(); ctx.roundRect(OX - 4, OY - 4, 10 * CS + 8, 10 * CS + 8, 10); ctx.fill();
  for (let n = 1; n <= 100; n++) { const [x, y] = cell(n), r = Math.floor((n - 1) / 10); ctx.fillStyle = ['#ffd6e2', '#e4dcff', '#d3f2f0', '#fff0bf', '#d9f0de'][(n + r) % 5]; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, 2); ctx.fillStyle = 'rgba(0,0,0,.05)'; ctx.fillRect(x - CS / 2, y + CS / 2 - 2, CS, 2); text(ctx, String(n), x - CS / 2 + 3, y - CS / 2 + 10, 8.5, '#8a82a8', 'left', 800); }
  { const [x, y] = cell(100); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { ctx.fillStyle = (i + j) % 2 ? '#352d5c' : '#fff'; ctx.fillRect(x - 8 + i * 5, y - 4 + j * 4, 5, 4); } ctx.fillStyle = '#352d5c'; ctx.fillRect(x - 9, y - 4, 1.5, 18); }
  for (const [a, b] of Object.entries(JUMP)) { if (b < a) continue; const [x1, y1] = cell(+a), [x2, y2] = cell(b), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L * 6, ny = dx / L * 6;
    ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(60,40,20,.25)'; ctx.lineWidth = 4; ctx.beginPath(); for (const sgn of [1, -1]) { ctx.moveTo(x1 + nx * sgn + 2, y1 + ny * sgn + 3); ctx.lineTo(x2 + nx * sgn + 2, y2 + ny * sgn + 3); } ctx.stroke();
    ctx.strokeStyle = '#9a6a3e'; ctx.lineWidth = 2.6; ctx.beginPath(); for (let k = 1; k < L / 10; k++) { const f = k * 10 / L; ctx.moveTo(x1 + dx * f + nx, y1 + dy * f + ny); ctx.lineTo(x1 + dx * f - nx, y1 + dy * f - ny); } ctx.stroke();
    ctx.strokeStyle = '#c99a62'; ctx.lineWidth = 3.4; ctx.beginPath(); for (const sgn of [1, -1]) { ctx.moveTo(x1 + nx * sgn, y1 + ny * sgn); ctx.lineTo(x2 + nx * sgn, y2 + ny * sgn); } ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1; ctx.stroke(); }
  let si = 0; for (const [a, b] of Object.entries(JUMP)) { if (b > a) continue; const [x1, y1] = cell(+a), [x2, y2] = cell(b), mx = (x1 + x2) / 2, col = SN[si++ % SN.length];
    const P = (u) => { const v = 1 - u, cx1 = mx + 30, cy1 = y1 + (y2 - y1) * 0.2, cx2 = mx - 30, cy2 = y1 + (y2 - y1) * 0.8; return [v * v * v * x1 + 3 * v * v * u * cx1 + 3 * v * u * u * cx2 + u * u * u * x2, v * v * v * y1 + 3 * v * v * u * cy1 + 3 * v * u * u * cy2 + u * u * u * y2]; };
    const N = 28; ctx.lineCap = 'round'; for (const [off, cc, wk] of [[2, 'rgba(30,20,40,.22)', 0], [0, '#24502f', 1.5], [0, col, 0]]) for (let k = 0; k < N; k++) { const [ax, ay] = P(k / N), [bx, by] = P((k + 1) / N); ctx.strokeStyle = cc; ctx.lineWidth = 8.5 * (1 - k / N * 0.75) + wk; ctx.beginPath(); ctx.moveTo(ax + off, ay + off * 1.5); ctx.lineTo(bx + off, by + off * 1.5); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.45)'; for (let k = 2; k < N - 2; k += 3) { const [ax, ay] = P(k / N); ctx.beginPath(); ctx.arc(ax, ay, 1.8 * (1 - k / N * 0.6), 0, 7); ctx.fill(); }
    const [hx, hy] = P(0), [qx, qy] = P(0.06), ang = Math.atan2(hy - qy, hx - qx); ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang); ctx.strokeStyle = '#e8364f'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(11, 0); ctx.lineTo(13, -2); ctx.moveTo(11, 0); ctx.lineTo(13, 2); ctx.stroke(); ctx.fillStyle = '#24502f'; ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 6.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 5.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(2.5, -2.6, 2, 0, 7); ctx.arc(2.5, 2.6, 2, 0, 7); ctx.fill(); ctx.fillStyle = '#1d1838'; ctx.beginPath(); ctx.arc(3.2, -2.6, 1, 0, 7); ctx.arc(3.2, 2.6, 1, 0, 7); ctx.fill(); ctx.restore(); } });
const NP = (mode) => (mode === 'duo' ? 2 : 4);
function play(s, m) { const v = 1 + Math.floor(Math.random() * 6), pos = s.pos.slice(), i = s.p - 1; let to = pos[i] + v; if (to > 100) to = 200 - to; const land = to; if (JUMP[to]) to = JUMP[to]; pos[i] = to;
  const again = v === 6 && to !== 100; return { ...s, pos, last: v, land, from: s.pos[i], p: again ? s.p : (s.p % s.np) + 1, who: s.p, n: s.n + 1 }; }
boardGame({
  W, H, modes: [['cpu', 'Đấu 3 máy', 'vs 3 CPUs'], ['duo', '2 người', '2 players'], ['duo4', '4 người', '4 players']], canUndo: false,
  aiMove(s, lv, cb) { cb('roll'); }, ai: { easy: [0, 0], hard: [0, 0] },
  names: (p, mode) => (mode === 'cpu' ? (p === 1 ? T('Bạn', 'You') : T('Máy ', 'CPU ') + (p - 1)) : T('Người ', 'Player ') + p),
  init(mode) { return { pos: new Array(NP(mode)).fill(0), np: NP(mode), p: 1, last: 0, n: 0, who: 0 }; },
  turn: (s) => s.p, moves: () => ['roll'], play,
  winner(s) { const i = s.pos.indexOf(100); return i < 0 ? 0 : i + 1; },
  click(x, y) { return inRect(x, y, ROLL) || (y < OY + 10 * CS && y > OY) ? 'roll' : null; },
  key(c, s, ui, go) { if (c === 'Space' || c === 'Enter') go('roll'); },
  onMove(m, a, b, ui, P, by) { ui.roll = 0.35; ui.anim = { i: by - 1, from: b.from, land: b.land, to: b.pos[by - 1], t: 0 }; Hub.sound.tone(260 + b.last * 50, 0.06, 'triangle', 0.1);
    if (b.land !== b.pos[by - 1]) setTimeout(() => { Hub.sound.tone(b.pos[by - 1] > b.land ? 880 : 180, 0.2, b.pos[by - 1] > b.land ? 'triangle' : 'sawtooth', 0.1); }, 500);
    if (b.pos[by - 1] - b.land >= 40 && (ui.mode !== 'cpu' || by === 1)) Hub.unlock('ladder'); if (b.land - b.pos[by - 1] >= 60 && (ui.mode !== 'cpu' || by === 1)) Hub.unlock('snake'); },
  onEnd(w, mode) { if (mode !== 'cpu') return Hub.unlock('duo'); if (w === 1) Hub.unlock('win'); },
  tick(dt, s, ui) { if (ui.roll > 0) ui.roll -= dt; if (ui.anim) ui.anim.t += dt; },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#f6ecd8'; ctx.fillRect(0, 0, W, H); BOARD(ctx); ctx.lineCap = 'butt';
    s.pos.forEach((p, i) => { let x, y; const an = ui.anim; if (an && an.i === i && an.t < 1) { const steps = Math.abs(an.land - an.from), k = Math.min(1, an.t / 0.5); if (k < 1 || steps === 0) { const fk = an.from + (an.land - an.from) * k, a0 = Math.floor(fk), fr = fk - a0, p0 = a0 ? cell(a0) : [OX - 14, OY + 10 * CS - 8 - i * 4], p1 = cell(Math.min(100, a0 + 1)); x = p0[0] + (p1[0] - p0[0]) * fr; y = p0[1] + (p1[1] - p0[1]) * fr - Math.sin(fr * Math.PI) * 9; } else { const k2 = Math.min(1, (an.t - 0.5) / 0.4), a = cell(an.land), b = cell(an.to); x = a[0] + (b[0] - a[0]) * k2; y = a[1] + (b[1] - a[1]) * k2; } } else [x, y] = p ? cell(p) : [OX - 14 + 0, OY + 10 * CS - 8 - i * 9];
      const ox = (i % 2) * 8 - 4, oy = (i >> 1) * 8 - 4; ctx.fillStyle = 'rgba(53,45,92,.25)'; ctx.beginPath(); ctx.ellipse(x + ox, y + oy + 6, 7, 3, 0, 0, 7); ctx.fill(); { const px = x + ox, py = y + oy, gg = ctx.createRadialGradient(px - 2.5, py - 3, 0.5, px, py, 8); gg.addColorStop(0, '#fff'); gg.addColorStop(0.3, PC[i]); gg.addColorStop(1, PC[i]); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(px, py, 7.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); if (i === s.p - 1 && (!ui.anim || ui.anim.t > 1.2)) { ctx.strokeStyle = PC[i]; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, 11, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } } });
    const rolling = ui.roll > 0; die(ctx, 50, OY + 10 * CS + 73, 50, rolling ? 1 + Math.floor((t * 20) % 6) : s.last || 1, { rot: rolling ? Math.sin(t * 30) * 0.4 : 0 });
    const human = ui.mode !== 'cpu' || s.p === 1; button(ctx, ...ROLL, T('Tung', 'Roll'), { disabled: !human, bg: PC[s.p - 1], icon: 'die' });
    s.pos.forEach((p, i) => { const yy = OY + 10 * CS + 18 + i * 20; ctx.fillStyle = i === s.p - 1 ? PC[i] : 'rgba(53,45,92,.07)'; ctx.beginPath(); ctx.roundRect(W - 66, yy, 56, 17, 8.5); ctx.fill(); ctx.fillStyle = PC[i]; ctx.beginPath(); ctx.arc(W - 57, yy + 8.5, 4.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.stroke(); text(ctx, String(p), W - 30, yy + 13, 11.5, i === s.p - 1 ? '#fff' : PC[i], 'center', 900); });
    if (s.last === 6 && s.who === s.p && ui.t < 1.5) text(ctx, T('Ra 6 – tung tiếp!', 'A six – roll again!'), W / 2, OY + 10 * CS + 34, 12, '#e8862a', 'center', 900);
  }
});
