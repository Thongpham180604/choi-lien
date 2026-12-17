// Caro Lồng Nhau – caro 3×3 với quân 3 cỡ. Quân lớn được úp chụp lên quân nhỏ hơn (của ai cũng được), quân trên bàn được nhấc sang ô khác. 3 quân trên cùng thẳng hàng là thắng.
import { boardGame, Hub, T, text } from './board.js';
const CS = 96, W = 360, OX = (W - 3 * CS) / 2, OY = 112, H = OY + 3 * CS + 120, COL = { 1: '#7b68c8', 2: '#e8536f' }, RAD = [0, 15, 26, 38];
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const top = (st) => (st.length ? st[st.length - 1] : null);
function lineOf(s, p) { return LINES.find((l) => l.every((c) => { const q = top(s.st[c]); return q && q[0] === p; })); }
// nước đi: from*100 + size*10 + to  (from = 9: từ kho)
function moves(s) { if (s.w) return []; const o = [], p = s.p;
  for (let z = 1; z <= 3; z++) if (s.res[p][z] > 0) for (let c = 0; c < 9; c++) { const q = top(s.st[c]); if (!q || q[1] < z) o.push(900 + z * 10 + c); }
  for (let f = 0; f < 9; f++) { const q = top(s.st[f]); if (!q || q[0] !== p) continue; for (let c = 0; c < 9; c++) { if (c === f) continue; const r = top(s.st[c]); if (!r || r[1] < q[1]) o.push(f * 100 + q[1] * 10 + c); } }
  return o; }
function play(s, m) { const f = Math.floor(m / 100), z = Math.floor(m / 10) % 10, c = m % 10, p = s.p; const st = s.st.map((a) => a.slice()), res = { 1: s.res[1].slice(), 2: s.res[2].slice() };
  if (f === 9) res[p][z]--; else st[f].pop(); st[c].push([p, z]); const t = { st, res, p: 3 - p, n: s.n + 1, w: 0, wl: null };
  const mine = lineOf(t, p), theirs = lineOf(t, 3 - p); if (mine) { t.w = p; t.wl = mine; } else if (theirs) { t.w = 3 - p; t.wl = theirs; } else if (t.n >= 60) t.w = 3; return t; }
const winner = (s) => s.w;
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; for (const m of ms) { const t = play(s, m); if (t.w === s.p) return m; } return ms[(Math.random() * ms.length) | 0]; }
const cpos = (c) => [OX + (c % 3) * CS + CS / 2, OY + ((c / 3) | 0) * CS + CS / 2];
const tray = (p) => (p === 1 ? OY + 3 * CS + 62 : 62);
function cup(ctx, x, y, p, z, ghost) { const r = RAD[z]; ctx.globalAlpha = ghost ? 0.4 : 1; ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.35, r, r * 0.9, 0, 0, 7); ctx.fill(); ctx.fillStyle = COL[p]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 0.15, Math.max(2, r * 0.12), 0, 7); ctx.arc(x + r * 0.2, y - r * 0.15, Math.max(2, r * 0.12), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
boardGame({
  W, H, ai: { easy: [250, 400], hard: [1500, 14000] }, maxDepth: 30, rolloutMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init: () => ({ st: Array.from({ length: 9 }, () => []), res: { 1: [0, 2, 2, 2], 2: [0, 2, 2, 2] }, p: 1, n: 0, w: 0 }),
  turn: (s) => s.p, moves, play, winner,
  click(x, y, s, ui) { const p = s.p, ty = tray(p);
    if (Math.abs(y - ty) < 42) { for (let z = 1; z <= 3; z++) { const tx = W / 2 + (z - 2) * 100; if (Math.abs(x - tx) < 44 && s.res[p][z] > 0) { ui.sel = ui.sel && ui.sel.f === 9 && ui.sel.z === z ? null : { f: 9, z }; return null; } } return null; }
    const cx = Math.floor((x - OX) / CS), cy = Math.floor((y - OY) / CS); if (cx < 0 || cy < 0 || cx > 2 || cy > 2) { ui.sel = null; return null; } const c = cy * 3 + cx, q = top(s.st[c]);
    if (ui.sel) { const m = ui.sel.f * 100 + ui.sel.z * 10 + c; if (moves(s).includes(m)) return m; }
    if (q && q[0] === p) { ui.sel = ui.sel && ui.sel.f === c ? null : { f: c, z: q[1] }; return null; } ui.sel = null; return null; },
  same: (a, b) => a === b,
  onMove(m, a, b, ui, P, by) { const [x, y] = cpos(m % 10); P.burst(x, y, COL[by], 10, 110, 0); Hub.sound.tone(300 + Math.floor(m / 10) % 10 * 120, 0.07, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.st.some((st) => st.length === 3)) Hub.unlock('tower'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d8cdef'; ctx.beginPath(); ctx.roundRect(OX - 6, OY - 6, 3 * CS + 12, 3 * CS + 12, 16); ctx.fill();
    for (let c = 0; c < 9; c++) { const x = OX + (c % 3) * CS, y = OY + ((c / 3) | 0) * CS; ctx.fillStyle = c % 2 ? '#e9e1f7' : '#f3eefb'; ctx.fillRect(x + 2, y + 2, CS - 4, CS - 4);
      if (s.wl && s.wl.includes(c)) { ctx.fillStyle = 'rgba(242,193,78,.4)'; ctx.fillRect(x + 2, y + 2, CS - 4, CS - 4); } if (ui.last != null && ui.last % 10 === c) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.strokeRect(x + 4, y + 4, CS - 8, CS - 8); }
      const st = s.st[c], q = top(st); if (q) { const [px, py] = cpos(c); if (st.length > 1) { const u = st[st.length - 2]; ctx.fillStyle = COL[u[0]]; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(px, py + RAD[q[1]] + 3, 4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } cup(ctx, px, py + (ui.sel && ui.sel.f === c ? -6 : 0), q[0], q[1]); if (st.length > 1) text(ctx, '×' + st.length, px + RAD[q[1]] - 2, py - RAD[q[1]] + 6, 11, '#352d5c', 'center', 900); } }
    for (const p of [1, 2]) { const ty = tray(p); text(ctx, (ui.mode === 'duo' ? (p === 1 ? T('Kho Tím', 'Purple stock') : T('Kho Hồng', 'Pink stock')) : p === 1 ? T('Kho của bạn', 'Your stock') : T('Kho của máy', 'CPU stock')), 14, ty - 34, 11, COL[p], 'left', 800);
      for (let z = 1; z <= 3; z++) { const tx = W / 2 + (z - 2) * 100; if (ui.sel && ui.sel.f === 9 && ui.sel.z === z && s.p === p) { ctx.fillStyle = 'rgba(242,193,78,.35)'; ctx.beginPath(); ctx.arc(tx, ty, 44, 0, 7); ctx.fill(); } if (s.res[p][z] > 0) cup(ctx, tx, ty, p, z); text(ctx, '×' + s.res[p][z], tx + 34, ty + 30, 12, '#655e85', 'center', 800); } }
    if (ui.sel) { const ms = moves(s); for (const m of ms) if (Math.floor(m / 100) === ui.sel.f && Math.floor(m / 10) % 10 === ui.sel.z) { const [x, y] = cpos(m % 10); ctx.strokeStyle = COL[s.p]; ctx.setLineDash([5, 5]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, RAD[ui.sel.z] + 4, 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
  }
});
