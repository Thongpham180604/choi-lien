// Đèn Giao Thông – bàn 3×4 dùng chung. Mỗi lượt: đặt đèn xanh vào ô trống, hoặc nâng xanh → vàng, vàng → đỏ. Ai tạo được 3 đèn cùng màu thẳng hàng là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { orb, frame, lastMark } from './fx.js';
import { cellAt } from './grid.js';
const C = 4, R = 3, CS = 78, W = 360, OX = (W - C * CS) / 2, OY = 70, H = OY + R * CS + 60;
const LC = ['#e9e1f7', '#3fb47a', '#f2c14e', '#e8536f'];
const LINES = []; for (let y = 0; y < R; y++) for (let x = 0; x + 2 < C; x++) LINES.push([0, 1, 2].map((k) => y * C + x + k)); for (let x = 0; x < C; x++) LINES.push([0, 1, 2].map((k) => k * C + x)); for (let x = 0; x + 2 < C; x++) { LINES.push([0, 1, 2].map((k) => k * C + x + k)); LINES.push([0, 1, 2].map((k) => k * C + x + 2 - k)); }
const line = (b) => LINES.find((l) => b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]);
function moves(s) { if (s.w) return []; const o = []; for (let i = 0; i < C * R; i++) if (s.b[i] < 3) o.push(i); return o; }
function play(s, i) { const b = s.b.slice(); b[i]++; const l = line(b); return { b, p: 3 - s.p, n: s.n + 1, w: l ? s.p : 0, wl: l || null }; }
const winner = (s) => s.w || (moves(s).length ? 0 : 3);
boardGame({
  W, H, ai: { easy: [200, 300], hard: [1200, 12000] }, maxDepth: 40,
  names: (p, mode) => (mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init: () => ({ b: new Array(C * R).fill(0), p: 1, n: 0, w: 0 }),
  turn: (s) => s.p, moves, play, winner,
  click(x, y, s) { const c = cellAt(x, y, OX, OY, CS, C, R); return c != null && s.b[c] < 3 ? c : null; },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, C, R),
  onMove(m, a, b, ui, P, by) { const x = OX + (m % C) * CS + CS / 2, y = OY + ((m / C) | 0) * CS + CS / 2; P.burst(x, y, LC[b.b[m]], 10, 110, 0); Hub.sound.tone([0, 520, 640, 780][b.b[m]], 0.07, 'sine', 0.09); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.wl && s.b[s.wl[0]] === 3) Hub.unlock('red'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    { const seq = [['#c9c3dd', T('trống', 'empty')], ['#3fb47a', T('xanh', 'green')], ['#f2c14e', T('vàng', 'yellow')], ['#e8536f', T('đỏ', 'red')]]; let x = W / 2 - 150; ctx.font = '800 12px ' + '"Be Vietnam Pro",system-ui,sans-serif'; seq.forEach(([c, l], i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + 6, 22, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#655e85'; ctx.textAlign = 'left'; ctx.fillText(l + (i < 3 ? '  →' : ''), x + 15, 26); x += 15 + ctx.measureText(l + (i < 3 ? '  →' : '')).width + 10; }); text(ctx, T('3 đèn cùng màu thẳng hàng là thắng · mỗi lượt đổi 1 đèn sang màu kế', '3 of a colour in a row wins · each turn advance one light'), W / 2, 44, 11.5, '#655e85', 'center', 800); }
    frame(ctx, OX - 10, OY - 10, C * CS + 20, R * CS + 20, 18, '#3b3266');
    for (let i = 0; i < C * R; i++) { const x = OX + (i % C) * CS + CS / 2, y = OY + ((i / C) | 0) * CS + CS / 2, v = s.b[i], win = s.wl && s.wl.includes(i);
      ctx.fillStyle = '#251f42'; ctx.beginPath(); ctx.arc(x, y, CS * 0.41, 0, 7); ctx.fill(); ctx.fillStyle = '#463d72'; ctx.beginPath(); ctx.arc(x, y + 2, CS * 0.37, 0, 7); ctx.fill();
      if (v) { if (win) { ctx.fillStyle = LC[v]; ctx.globalAlpha = 0.35 + Math.sin(t * 8) * 0.15; ctx.beginPath(); ctx.arc(x, y, CS * 0.48, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } const pop = ui.last === i ? Math.min(1, 0.55 + ui.t * 4) : 1; ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = LC[v]; ctx.shadowColor = LC[v]; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(x, y, CS * 0.4, 0, 7); ctx.fill(); ctx.restore(); orb(ctx, x, y, CS * 0.34 * pop, LC[v], { flat: 1 }); }
      const me = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1; if (me && ui.hover === i && v < 3 && !s.w) { ctx.strokeStyle = LC[v + 1]; ctx.lineWidth = 4; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(x, y, CS * 0.4, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      if (ui.last === i) lastMark(ctx, x, y, CS * 0.45, t, '#fff'); }
    const left = s.b.reduce((a, v) => a + 3 - v, 0); text(ctx, T('Còn ', '') + left + T(' lượt đổi đèn trên bàn', ' light changes left on the board'), W / 2, OY + R * CS + 40, 12, '#655e85', 'center', 700);
  }
});
