// Bốn Đặc Điểm – 16 quân, mỗi quân mang 4 đặc điểm (cao/thấp, tím/cam, tròn/vuông, rỗng/đặc). Bạn đặt quân ĐỐI THỦ chọn cho mình, rồi chọn quân để họ đặt. Ai đặt quân hoàn thành 4 quân thẳng hàng có chung ít nhất 1 đặc điểm là thắng.
import { boardGame, Hub, T, text } from './board.js';
const CS = 70, W = 360, OX = (W - 4 * CS) / 2, OY = 70, H = OY + 4 * CS + 200;
const LINES = []; for (let k = 0; k < 4; k++) { LINES.push([0, 1, 2, 3].map((x) => k * 4 + x)); LINES.push([0, 1, 2, 3].map((y) => y * 4 + k)); } LINES.push([0, 5, 10, 15]); LINES.push([3, 6, 9, 12]);
const share = (b, l) => { if (l.some((c) => b[c] < 0)) return false; let a = 15, o = 15; for (const c of l) { a &= b[c]; o &= ~b[c] & 15; } return (a | o) !== 0; };
// nước đi = cell*17 + give (cell = 16: chỉ trao quân ở lượt đầu; give = 16: không trao vì đã thắng/hết quân)
const K = 17;
function moves(s) { if (s.w) return []; const o = [], av = []; for (let q = 0; q < 16; q++) if (!s.used[q] && q !== s.give) av.push(q);
  if (s.give < 0) { for (const q of av) o.push(16 * K + q); return o; }
  for (let c = 0; c < 16; c++) if (s.b[c] < 0) { const b = s.b.slice(); b[c] = s.give; const win = LINES.some((l) => l.includes(c) && share(b, l)); if (win || !av.length) o.push(c * K + 16); else for (const q of av) o.push(c * K + q); }
  return o; }
function play(s, m) { const cell = Math.floor(m / K), g = m % K, b = s.b.slice(), used = s.used.slice(); let w = 0, wl = null;
  if (cell < 16) { b[cell] = s.give; used[s.give] = 1; wl = LINES.find((l) => l.includes(cell) && share(b, l)) || null; if (wl) w = s.p; }
  const t = { b, used, give: w || g === 16 ? -1 : g, p: 3 - s.p, n: s.n + 1, w, wl };
  if (!w && used.every((u) => u)) t.w = 3; return t; }
const winner = (s) => s.w;
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null;
  for (const m of ms) { const t = play(s, m); if (t.w === s.p) return m; }
  for (let k = 0; k < 6; k++) { const m = ms[(Math.random() * ms.length) | 0], t = play(s, m); if (t.give < 0) return m; if (!moves(t).some((x) => play(t, x).w === t.p)) return m; } return ms[(Math.random() * ms.length) | 0]; }
function pc(ctx, x, y, q, sc = 1, ghost) { const tall = q & 1, dark = q & 2, sq = q & 4, hol = q & 8, r = 15 * sc, h = (tall ? 26 : 14) * sc; ctx.globalAlpha = ghost ? 0.35 : 1;
  ctx.fillStyle = 'rgba(53,45,92,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 4 * sc, r + 2, r * 0.5, 0, 0, 7); ctx.fill();
  const c1 = dark ? '#7b68c8' : '#f0a868', c2 = dark ? '#5d4aa8' : '#d98a4a';
  if (sq) { ctx.fillStyle = c2; ctx.fillRect(x - r, y - h, r * 2, h); ctx.fillStyle = c1; ctx.beginPath(); ctx.roundRect(x - r, y - h - r * 0.5, r * 2, r, 4); ctx.fill(); }
  else { ctx.fillStyle = c2; ctx.fillRect(x - r, y - h, r * 2, h); ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, Math.PI); ctx.fill(); ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x, y - h, r, r * 0.5, 0, 0, 7); ctx.fill(); }
  if (hol) { ctx.fillStyle = '#352d5c'; ctx.beginPath(); ctx.ellipse(x, y - h, r * 0.45, r * 0.22, 0, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
const cp = (c) => [OX + (c % 4) * CS + CS / 2, OY + (c >> 2) * CS + CS / 2 + 10];
const trayPos = (q) => [24 + (q % 8) * 44, OY + 4 * CS + 70 + (q >> 3) * 62];
boardGame({ loupe: 34, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, ai: { easy: [300, 400], hard: [1600, 6000] }, maxDepth: 20, rolloutMove,
  names: (p, mode) => (mode === 'duo' ? T('Người ', 'Player ') + p : p === 1 ? T('Bạn', 'You') : T('Máy', 'CPU')),
  init: () => ({ b: new Array(16).fill(-1), used: new Array(16).fill(0), give: -1, p: 1, n: 0, w: 0 }),
  turn: (s) => s.p, moves, play, winner, same: (a, b) => a === b,
  extra: (s) => (s.give < 0 ? T('chọn quân trao cho đối thủ', 'pick a piece to hand over') : T('đặt quân được trao', 'place the piece you got')),
  click(x, y, s, ui) { const ms = moves(s);
    if (s.give < 0) { for (let q = 0; q < 16; q++) { const [tx, ty] = trayPos(q); if (!s.used[q] && Math.abs(x - tx) < 20 && y > ty - 40 && y < ty + 10) return 16 * K + q; } return null; }
    const cx = Math.floor((x - OX) / CS), cy = Math.floor((y - OY) / CS);
    if (cx >= 0 && cy >= 0 && cx < 4 && cy < 4) { const c = cy * 4 + cx; if (s.b[c] >= 0) return null; if (ms.includes(c * K + 16)) return c * K + 16; ui.sel = c; return null; }
    if (ui.sel != null) for (let q = 0; q < 16; q++) { const [tx, ty] = trayPos(q); if (!s.used[q] && q !== s.give && Math.abs(x - tx) < 20 && y > ty - 40 && y < ty + 10) { const m = ui.sel * K + q; return ms.includes(m) ? m : null; } }
    return null; },
  onMove(m, a, b, ui, P, by) { const c = Math.floor(m / K); if (c < 16) { const [x, y] = cp(c); P.burst(x, y - 12, by === 1 ? '#7b68c8' : '#e8536f', 8, 90, 0); } Hub.sound.tone(by === 1 ? 540 : 420, 0.06, 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n >= 14) Hub.unlock('last'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Đặt quân được trao · 4 quân thẳng hàng chung 1 đặc điểm là thắng', 'Place the piece you\'re given · 4 in a line sharing a trait wins'), W / 2, 30, 11.5, '#655e85', 'center', 800);
    ctx.fillStyle = '#d8cdef'; ctx.beginPath(); ctx.roundRect(OX - 8, OY - 8, 4 * CS + 16, 4 * CS + 16, 20); ctx.fill();
    for (let c = 0; c < 16; c++) { const [x, y] = cp(c); ctx.fillStyle = s.wl && s.wl.includes(c) ? '#f7dc8a' : ui.sel === c ? '#fff2c4' : '#f3eefb'; ctx.beginPath(); ctx.arc(x, y - 10, CS * 0.42, 0, 7); ctx.fill(); if (ui.last != null && Math.floor(ui.last / K) === c) { ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke(); } if (s.b[c] >= 0) pc(ctx, x, y, s.b[c]); }
    const me = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    if (s.give >= 0) { text(ctx, (me ? T('Bạn cần đặt quân này:', 'Place this piece:') : T('Máy đang đặt:', 'CPU is placing:')), W / 2 - 30, OY + 4 * CS + 30, 12, '#352d5c', 'right', 800); pc(ctx, W / 2 + 10, OY + 4 * CS + 40, s.give, 0.9); if (ui.sel != null && me) { const [x, y] = cp(ui.sel); pc(ctx, x, y, s.give, 1, true); } }
    else if (!s.w) text(ctx, me ? T('Chọn một quân để trao cho đối thủ', 'Choose a piece to give your rival') : T('Máy đang chọn quân cho bạn…', 'CPU is choosing your piece…'), W / 2, OY + 4 * CS + 36, 12, '#352d5c', 'center', 800);
    if (ui.sel != null && s.give >= 0 && me) text(ctx, T('Giờ chọn quân trao cho đối thủ ↓', 'Now pick a piece for your rival ↓'), W / 2, OY + 4 * CS + 58, 11, '#e8536f', 'center', 800);
    for (let q = 0; q < 16; q++) { if (s.used[q] || q === s.give) continue; const [tx, ty] = trayPos(q); pc(ctx, tx, ty, q, 0.7); }
    text(ctx, T('Cao/thấp · tím/cam · tròn/vuông · rỗng/đặc', 'Tall/short · purple/orange · round/square · hollow/solid'), W / 2, H - 8, 10.5, '#655e85', 'center', 700);
  }
});
