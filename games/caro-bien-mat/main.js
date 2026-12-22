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
const COL = { 1: ['#8f7cf0', '#5a45b8', '#c9bfff'], 2: ['#ff6f8c', '#c8304f', '#ffc2cf'] };
function mark(ctx, p, x, y, a, sc = 1) { ctx.globalAlpha = a; ctx.lineCap = 'round'; const r = 25 * sc, c = COL[p];
  const path = () => { ctx.beginPath(); if (p === 1) { ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); } else ctx.arc(x, y, r, 0, 7); };
  ctx.save(); ctx.translate(2, 4); ctx.strokeStyle = 'rgba(40,20,70,.22)'; ctx.lineWidth = 14 * sc; path(); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = c[1]; ctx.lineWidth = 14 * sc; path(); ctx.stroke();
  ctx.strokeStyle = c[0]; ctx.lineWidth = 10 * sc; path(); ctx.stroke();
  ctx.save(); ctx.translate(-1.5, -2); ctx.strokeStyle = c[2]; ctx.globalAlpha = a * 0.7; ctx.lineWidth = 3 * sc; path(); ctx.stroke(); ctx.restore();
  ctx.globalAlpha = 1; }
let BG = null, BGK = '';
function backdrop(ctx) { const k = ctx.getTransform().a, key = k.toFixed(3);
  if (BGK !== key) { BGK = key; BG = document.createElement('canvas'); BG.width = Math.ceil(W * k); BG.height = Math.ceil(H * k); const g = BG.getContext('2d'); g.scale(k, k);
    let gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2e2760'); gr.addColorStop(1, '#4b2f6e'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { const x = (i * 97) % W, y = (i * 53 + (i * i) % 41) % H; g.fillStyle = 'rgba(255,255,255,' + (0.05 + (i % 5) * 0.03) + ')'; g.beginPath(); g.arc(x, y, 0.8 + (i % 3) * 0.6, 0, 7); g.fill(); }
    gr = g.createRadialGradient(W / 2, OY + 1.5 * CS, 20, W / 2, OY + 1.5 * CS, 260); gr.addColorStop(0, 'rgba(170,140,255,.35)'); gr.addColorStop(1, 'rgba(170,140,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const bx = OX - 10, by = OY - 10, bw = 3 * CS + 20;
    g.save(); g.shadowColor = 'rgba(10,0,30,.55)'; g.shadowBlur = 24; g.shadowOffsetY = 10; g.fillStyle = '#f6f0ff'; g.beginPath(); g.roundRect(bx, by, bw, bw, 22); g.fill(); g.restore();
    gr = g.createLinearGradient(0, by, 0, by + bw); gr.addColorStop(0, '#fffdfd'); gr.addColorStop(1, '#e9e0fb'); g.fillStyle = gr; g.beginPath(); g.roundRect(bx, by, bw, bw, 22); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); g.roundRect(bx + 1, by + 1, bw - 2, bw - 2, 21); g.stroke();
    for (let i = 0; i < 9; i++) { const cx = OX + (i % 3) * CS + 7, cy = OY + ((i / 3) | 0) * CS + 7, cw = CS - 14;
      gr = g.createLinearGradient(0, cy, 0, cy + cw); gr.addColorStop(0, '#e4daf7'); gr.addColorStop(1, '#f7f3ff'); g.fillStyle = gr; g.beginPath(); g.roundRect(cx, cy, cw, cw, 14); g.fill();
      g.strokeStyle = 'rgba(120,100,180,.18)'; g.lineWidth = 1.5; g.stroke(); }
  }
  ctx.drawImage(BG, 0, 0, W, H); }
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
    backdrop(ctx);
    text(ctx, T('Mỗi bên giữ tối đa 3 dấu – dấu mờ sẽ biến mất ở lượt sau', 'Max 3 marks each – the faded one vanishes next'), W / 2, 30, 12, '#e6dcff', 'center', 800);
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1, L = line(s);
    for (const p of [1, 2]) s.q[p - 1].forEach((i, k) => { const [x, y] = pos(i); const fading = s.q[p - 1].length >= 3 && k === 0 && s.p === p && !L; const born = ui.last === i && ui.t < 0.2 ? 0.6 + ui.t * 2 : 1; mark(ctx, p, x, y, fading ? 0.3 + Math.sin(ui.t * 6) * 0.08 : 1, born); });
    if (human && !L && ui.hover != null && moves(s).includes(ui.hover)) { const [x, y] = pos(ui.hover); mark(ctx, s.p, x, y, 0.22); }
    if (L) { const [a, b] = pos(L[0]), [c, d] = pos(L[2]); const g = Math.min(1, (ui.t || 0) * 3 + 0.2), ex = a + (c - a) * g, ey = b + (d - b) * g; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,214,90,.45)'; ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(ex, ey); ctx.stroke(); ctx.strokeStyle = '#ffc43d'; ctx.lineWidth = 8; ctx.stroke(); }
    for (const p of [1, 2]) { const n = s.q[p - 1].length; text(ctx, (p === 1 ? 'X' : 'O') + ': ' + '●'.repeat(n) + '○'.repeat(3 - n), p === 1 ? OX + 40 : OX + 3 * CS - 40, OY + 3 * CS + 38, 15, p === 1 ? '#c9bfff' : '#ffb3c3', 'center', 800); }
  }
});
