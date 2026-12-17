// Caro Biến Mất – caro 3×3 nhưng mỗi bên chỉ giữ tối đa 3 dấu: đặt dấu thứ tư thì dấu cũ nhất biến mất. Không bao giờ hòa kiểu cũ!
import { boardGame, Hub, T, text } from './board.js';
const W = 360, CS = 96, OX = (W - 3 * CS) / 2, OY = 64, H = OY + 3 * CS + 60;
const L3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const bd = (s) => { const b = new Array(9).fill(0); s.q[0].forEach((i) => (b[i] = 1)); s.q[1].forEach((i) => (b[i] = 2)); return b; };
function moves(s) { const b = bd(s), mine = s.q[s.p - 1], gone = mine.length >= 3 ? mine[0] : -1, o = []; for (let i = 0; i < 9; i++) if (!b[i] && i !== gone) o.push(i); return o; }
function play(s, m) { const q = [s.q[0].slice(), s.q[1].slice()], me = q[s.p - 1]; if (me.length >= 3) me.shift(); me.push(m); return { q, p: 3 - s.p, n: s.n + 1 }; }
function line(s) { const b = bd(s); for (const L of L3) { const v = b[L[0]]; if (v && b[L[1]] === v && b[L[2]] === v) return L; } return null; }
function winner(s) { const L = line(s); if (L) return bd(s)[L[0]]; return s.n >= 60 ? 3 : 0; }
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; for (const m of ms) if (line(play(s, m))) return m; return ms[Math.floor(Math.random() * ms.length)]; }
const pos = (i) => [OX + (i % 3) * CS + CS / 2, OY + ((i / 3) | 0) * CS + CS / 2];
function mark(ctx, p, x, y, a, sc = 1) { ctx.globalAlpha = a; ctx.lineCap = 'round'; ctx.lineWidth = 12 * sc; const r = 26 * sc;
  if (p === 1) { ctx.strokeStyle = '#7b68c8'; ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); }
  else { ctx.strokeStyle = '#e8536f'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); } ctx.globalAlpha = 1; }
boardGame({
  W, H, ai: { easy: [200, 200], hard: [1200, 9000] }, maxDepth: 30, rolloutMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? 'X' : 'O') : p === 1 ? T('Bạn (X)', 'You (X)') : T('Máy (O)', 'CPU (O)')),
  init() { return { q: [[], []], p: 1, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  click(x, y) { const c = Math.floor((x - OX) / CS), r = Math.floor((y - OY) / CS); return c >= 0 && r >= 0 && c < 3 && r < 3 ? r * 3 + c : null; },
  hoverAt(x, y) { return this.click(x, y); },
  onMove(m, a, b, ui, P, by) { const me = a.q[by - 1]; if (me.length >= 3) { const [x, y] = pos(me[0]); P.burst(x, y, by === 1 ? '#a99be0' : '#f6a6c5', 14, 110, 120); } Hub.sound.tone(by === 1 ? 600 : 470, 0.06, 'triangle', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n >= 15) Hub.unlock('long'); } },
  draw(ctx, s, ui) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Mỗi bên giữ tối đa 3 dấu – dấu mờ sẽ biến mất ở lượt sau', 'Max 3 marks each – the faded one vanishes next'), W / 2, 30, 12, '#655e85', 'center', 800);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(OX - 8, OY - 8, 3 * CS + 16, 3 * CS + 16, 18); ctx.fill();
    ctx.strokeStyle = '#d8cdef'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 1; k < 3; k++) { ctx.moveTo(OX + k * CS, OY + 8); ctx.lineTo(OX + k * CS, OY + 3 * CS - 8); ctx.moveTo(OX + 8, OY + k * CS); ctx.lineTo(OX + 3 * CS - 8, OY + k * CS); } ctx.stroke();
    const human = ui.mode === 'duo' || s.p === 1, L = line(s);
    for (const p of [1, 2]) s.q[p - 1].forEach((i, k) => { const [x, y] = pos(i); const fading = s.q[p - 1].length >= 3 && k === 0 && s.p === p && !L; const born = ui.last === i && ui.t < 0.2 ? 0.6 + ui.t * 2 : 1; mark(ctx, p, x, y, fading ? 0.3 + Math.sin(ui.t * 6) * 0.08 : 1, born); });
    if (human && !L && ui.hover != null && moves(s).includes(ui.hover)) { const [x, y] = pos(ui.hover); mark(ctx, s.p, x, y, 0.22); }
    if (L) { const [a, b] = pos(L[0]), [c, d] = pos(L[2]); ctx.strokeStyle = '#3fb47a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
    for (const p of [1, 2]) { const n = s.q[p - 1].length; text(ctx, (p === 1 ? 'X' : 'O') + ': ' + '●'.repeat(n) + '○'.repeat(3 - n), p === 1 ? OX + 40 : OX + 3 * CS - 40, OY + 3 * CS + 38, 15, p === 1 ? '#7b68c8' : '#e8536f', 'center', 800); }
  }
});
