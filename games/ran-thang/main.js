// Rắn và Thang – trò cá cược may rủi kinh điển: tung xúc xắc, leo thang vọt lên, gặp rắn trượt xuống. Ai về ô 100 trước thắng. Chơi 2–4 người.
import { boardGame, Hub, T, text } from './board.js';
import { die, button, inRect } from './grid.js';
const W = 360, CS = 34, OX = (W - 10 * CS) / 2, OY = 40, H = OY + 10 * CS + 110, ROLL = [W / 2 - 70, OY + 10 * CS + 50, 140, 46];
const JUMP = { 3: 22, 8: 30, 17: 4, 20: 41, 28: 84, 33: 13, 39: 58, 50: 67, 54: 34, 62: 19, 64: 60, 71: 91, 77: 98, 87: 24, 93: 73, 95: 75, 99: 78 };
const PC = ['#7b68c8', '#e8536f', '#3fb47a', '#f2c14e'];
const cell = (n) => { const r = Math.floor((n - 1) / 10), c = (n - 1) % 10, col = r % 2 ? 9 - c : c; return [OX + col * CS + CS / 2, OY + (9 - r) * CS + CS / 2]; };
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
    ctx.fillStyle = '#fdf6e8'; ctx.fillRect(0, 0, W, H);
    for (let n = 1; n <= 100; n++) { const [x, y] = cell(n), r = Math.floor((n - 1) / 10); ctx.fillStyle = ['#ffe1ea', '#ece6ff', '#dff6f5', '#fff4cf', '#e3f4e7'][(n + r) % 5]; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); text(ctx, String(n), x - CS / 2 + 3, y - CS / 2 + 10, 8.5, '#9a92b8', 'left', 700); }
    text(ctx, '🏁', ...cell(100).map((v, i) => v + (i ? 7 : 0)), 16, '#000');
    for (const [a, b] of Object.entries(JUMP)) { const [x1, y1] = cell(+a), [x2, y2] = cell(b);
      if (b > a) { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L * 6, ny = dx / L * 6; ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x1 + nx, y1 + ny); ctx.lineTo(x2 + nx, y2 + ny); ctx.moveTo(x1 - nx, y1 - ny); ctx.lineTo(x2 - nx, y2 - ny); for (let k = 1; k < L / 10; k++) { const f = k * 10 / L; ctx.moveTo(x1 + dx * f + nx, y1 + dy * f + ny); ctx.lineTo(x1 + dx * f - nx, y1 + dy * f - ny); } ctx.stroke(); }
      else { ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; ctx.moveTo(x1, y1); ctx.bezierCurveTo(mx + 30, y1 + (y2 - y1) * 0.2, mx - 30, y1 + (y2 - y1) * 0.8, x2, y2); ctx.stroke(); ctx.lineCap = 'butt'; ctx.fillStyle = '#2a8a58'; ctx.beginPath(); ctx.arc(x1, y1, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x1 - 2, y1 - 2, 1.6, 0, 7); ctx.arc(x1 + 2, y1 - 2, 1.6, 0, 7); ctx.fill(); } }
    s.pos.forEach((p, i) => { let x, y; const an = ui.anim; if (an && an.i === i && an.t < 1) { const steps = Math.abs(an.land - an.from), k = Math.min(1, an.t / 0.5); if (k < 1 || steps === 0) { const at = Math.round(an.from + (an.land - an.from) * k); [x, y] = at ? cell(at) : [OX - 14, OY + 10 * CS - 8 - i * 4]; } else { const k2 = Math.min(1, (an.t - 0.5) / 0.4), a = cell(an.land), b = cell(an.to); x = a[0] + (b[0] - a[0]) * k2; y = a[1] + (b[1] - a[1]) * k2; } } else [x, y] = p ? cell(p) : [OX - 14 + 0, OY + 10 * CS - 8 - i * 9];
      const ox = (i % 2) * 8 - 4, oy = (i >> 1) * 8 - 4; ctx.fillStyle = 'rgba(53,45,92,.25)'; ctx.beginPath(); ctx.ellipse(x + ox, y + oy + 6, 7, 3, 0, 0, 7); ctx.fill(); ctx.fillStyle = PC[i]; ctx.beginPath(); ctx.arc(x + ox, y + oy, 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); });
    const rolling = ui.roll > 0; die(ctx, 50, OY + 10 * CS + 73, 50, rolling ? 1 + Math.floor((t * 20) % 6) : s.last || 1, { rot: rolling ? Math.sin(t * 30) * 0.4 : 0 });
    const human = ui.mode !== 'cpu' || s.p === 1; button(ctx, ...ROLL, T('Tung', 'Roll'), { disabled: !human, bg: PC[s.p - 1], icon: 'die' });
    s.pos.forEach((p, i) => text(ctx, (i + 1) + ': ' + p, W - 40, OY + 10 * CS + 30 + i * 18, 12, PC[i], 'center', 900));
    if (s.last === 6 && s.who === s.p && ui.t < 1.5) text(ctx, T('Ra 6 – tung tiếp!', 'A six – roll again!'), W / 2, OY + 10 * CS + 34, 12, '#e8862a', 'center', 900);
  }
});
