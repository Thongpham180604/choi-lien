// Kim Tự Tháp – xếp bi thành kim tự tháp 4×4 → 3×3 → 2×2 → 1. Mỗi bên 15 bi. Đặt bi, hoặc nâng bi lên tầng cao để tiết kiệm. Tạo ô vuông 2×2 cùng màu thì được lấy lại 1 bi. Ai đặt viên đỉnh là thắng; hết bi là thua.
import { boardGame, Hub, T, text } from './board.js';
import { ring } from './grid.js';
const CS = 66, W = 360, OX = (W - 4 * CS) / 2, OY = 96, H = OY + 4 * CS + 74;
const P = []; const IDX = {}; for (let l = 0; l < 4; l++) for (let y = 0; y < 4 - l; y++) for (let x = 0; x < 4 - l; x++) { IDX[l + ',' + x + ',' + y] = P.length; P.push({ l, x, y }); }
const SUP = P.map((q) => (q.l ? [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => IDX[q.l - 1 + ',' + (q.x + a) + ',' + (q.y + b)]) : []));
const ABOVE = P.map(() => []); SUP.forEach((s, i) => s.forEach((j) => ABOVE[j].push(i)));
const SQ = []; for (let l = 0; l < 3; l++) for (let y = 0; y < 3 - l; y++) for (let x = 0; x < 3 - l; x++) SQ.push([[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => IDX[l + ',' + (x + a) + ',' + (y + b)]));
const SQOF = P.map((_, i) => SQ.filter((q) => q.includes(i)));
const TOP = 29;
const canPlace = (b, i) => !b[i] && SUP[i].every((j) => b[j]);
const free = (b, i) => b[i] && ABOVE[i].every((j) => !b[j]);
function squareAt(b, i) { return SQOF[i].some((q) => q.every((j) => b[j] === b[i])); }
function moves(s) {
  if (s.w) return []; const o = [], b = s.b, p = s.p; const spots = []; for (let i = 0; i < 30; i++) if (canPlace(b, i)) spots.push(i);
  const push = (from, to) => { const nb = b.slice(); if (from >= 0) nb[from] = 0; nb[to] = p; if (squareAt(nb, to)) { let any = false; for (let k = 0; k < 30; k++) if (nb[k] === p && free(nb, k)) { o.push([from, to, k]); any = true; } if (!any) o.push([from, to, -1]); } else o.push([from, to, -1]); };
  if (s.r[p - 1] > 0) for (const t of spots) push(-1, t);
  for (let f = 0; f < 30; f++) if (b[f] === p && free(b, f)) for (const t of spots) if (P[t].l > P[f].l && !SUP[t].includes(f)) { const nb = b.slice(); nb[f] = 0; if (canPlace(nb, t)) push(f, t); }
  return o;
}
function play(s, [f, t, rem]) {
  const b = s.b.slice(), r = s.r.slice(), p = s.p; if (f >= 0) b[f] = 0; else r[p - 1]--; b[t] = p; let sq = false; if (rem >= 0) { b[rem] = 0; r[p - 1]++; sq = true; }
  const n = { b, r, p: 3 - p, n: s.n + 1, w: 0, sq, raise: f >= 0 };
  if (b[TOP]) n.w = b[TOP]; else if (!moves(n).length) n.w = p; return n;
}
const winner = (s) => s.w || 0;
function ev(s, me) { let v = (s.r[me - 1] - s.r[2 - me]) * 10; for (const q of SQ) { let m = 0, o = 0, e = -1; for (const j of q) { if (s.b[j] === me) m++; else if (s.b[j]) o++; else e = j; } if (m === 3 && !o && e >= 0 && canPlace(s.b, e)) v += 3; if (o === 3 && !m && e >= 0 && canPlace(s.b, e)) v -= 3; } return v; }
function nega(s, d, al, be, end) { if (s.w) return s.w === s.p ? 1000 + d : -1000 - d; if (d === 0) return ev(s, s.p); if (performance.now() > end) throw 0; const ms = moves(s); ms.sort((a, b) => (b[2] >= 0) - (a[2] >= 0) || (b[0] >= 0) - (a[0] >= 0)); let best = -1e9; for (const m of ms) { const v = -nega(play(s, m), d - 1, -be, -al, end); if (v > best) best = v; if (v > al) al = v; if (al >= be) break; } return best; }
function aiMove(s, lv, cb) { const ms = moves(s); const hard = lv === 'hard', end = performance.now() + (hard ? 900 : 150); let best = ms[0];
  for (let d = 1; d <= (hard ? 7 : 2); d++) { try { let bv = -1e9, bm = best; for (const m of [best, ...ms.filter((q) => q !== best)]) { const v = -nega(play(s, m), d - 1, -1e9, -bv, end) + (hard ? Math.random() * 0.1 : Math.random() * 8); if (v > bv) { bv = v; bm = m; } } best = bm; if (bv > 900) break; } catch (e) { break; } }
  cb(best); }
const pos = (i) => { const q = P[i]; return [OX + (q.x + 0.5 + q.l / 2) * CS, OY + (q.y + 0.5 + q.l / 2) * CS - q.l * 4]; };
const RAD = CS * 0.46;
function hit(x, y, b) { for (let l = 3; l >= 0; l--) for (let i = 0; i < 30; i++) if (P[i].l === l && (b[i] || canPlace(b, i))) { const [a, c] = pos(i); if (Math.hypot(x - a, y - c) < RAD * 0.85) return i; } return null; }
function ball(ctx, x, y, r, p, l, a = 1) { ctx.globalAlpha = a; ctx.fillStyle = 'rgba(53,45,92,' + (0.12 + l * 0.05) + ')'; ctx.beginPath(); ctx.ellipse(x + 2 + l * 1.5, y + r * 0.3 + l * 2, r, r * 0.9, 0, 0, 7); ctx.fill(); const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, p === 1 ? '#c9bdf2' : '#ffc3d3'); g.addColorStop(1, p === 1 ? '#6c58bf' : '#d9476a'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
boardGame({
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init: () => ({ b: new Array(30).fill(0), r: [15, 15], p: 1, n: 0, w: 0 }),
  turn: (s) => s.p, moves, play, winner, same: (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2],
  click(x, y, s, ui) {
    const ms = moves(s), c = hit(x, y, s.b);
    if (ui.pend) { const m = ms.find((q) => q[0] === ui.pend[0] && q[1] === ui.pend[1] && q[2] === c); if (m) { ui.pend = null; return m; } return null; }
    if (c == null) { ui.sel = null; return null; }
    if (s.b[c] === s.p) { ui.sel = ui.sel === c ? null : ms.some((q) => q[0] === c) ? c : null; if (ui.sel == null && !ms.some((q) => q[0] === c)) Hub.sound.tone(200, 0.05, 'square', 0.04); return null; }
    if (s.b[c]) return null;
    const f = ui.sel != null ? ui.sel : -1; const opts = ms.filter((q) => q[0] === f && q[1] === c); ui.sel = null; if (!opts.length) return null;
    if (opts.length === 1) return opts[0]; ui.pend = [f, c]; Hub.sound.tone(760, 0.1, 'sine', 0.08); return null;
  },
  onMove(m, a, b, ui, P2, by) { ui.pend = null; const [x, y] = pos(m[1]); P2.burst(x, y, by === 1 ? '#7b68c8' : '#e8536f', m[2] >= 0 ? 18 : 7, 110, 0); Hub.sound.tone(m[0] >= 0 ? 700 : by === 1 ? 520 : 420, 0.08, 'sine', 0.09); if (m[2] >= 0) { const [u, v] = pos(m[2]); P2.burst(u, v, '#f2c14e', 14, 120, 0); Hub.sound.tone(990, 0.12, 'triangle', 0.08); if (by === 1) ui.sqN = (ui.sqN || 0) + 1; } },
  onEnd(w, mode, s, ui) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.r[0] >= 3) Hub.unlock('spare'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    const me = (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1) && !s.w;
    text(ctx, ui.pend ? T('Ô vuông 2×2! Chạm 1 bi của bạn (viền vàng) để lấy lại', '2×2 square! Tap one of your balls (gold ring) to take back') : ui.sel != null ? T('Chạm chỗ trống ở tầng cao hơn để nâng bi', 'Tap a higher spot to raise the ball') : T('Đặt bi · hoặc chạm bi của bạn để nâng lên tầng trên', 'Place a ball · or tap one of yours to raise it'), W / 2, 30, 12, ui.pend ? '#c98a00' : '#655e85', 'center', 800);
    for (const p of [1, 2]) { const x0 = p === 1 ? 18 : W - 18, n = s.r[p - 1]; text(ctx, (p === 1 ? T('Tím ', 'Purple ') : T('Hồng ', 'Pink ')) + n, x0, 56, 12.5, p === 1 ? '#6c58bf' : '#d9476a', p === 1 ? 'left' : 'right', 900); for (let k = 0; k < n; k++) ball(ctx, p === 1 ? 24 + (k % 8) * 12 : W - 24 - (k % 8) * 12, 68 + ((k / 8) | 0) * 11, 5, p, 0); }
    ctx.fillStyle = '#efe3cf'; ctx.beginPath(); ctx.roundRect(OX - 12, OY - 12, 4 * CS + 24, 4 * CS + 24, 18); ctx.fill(); ctx.fillStyle = '#e4d3b8'; for (let i = 0; i < 16; i++) { const [x, y] = pos(i); ctx.beginPath(); ctx.arc(x, y, RAD * 0.8, 0, 7); ctx.fill(); }
    const pendOpts = ui.pend ? moves(s).filter((q) => q[0] === ui.pend[0] && q[1] === ui.pend[1]).map((q) => q[2]) : [];
    const b = s.b.slice(); if (ui.pend) { if (ui.pend[0] >= 0) b[ui.pend[0]] = 0; b[ui.pend[1]] = s.p; }
    const ms = me && !ui.pend ? moves(s) : [];
    for (let l = 0; l < 4; l++) for (let i = 0; i < 30; i++) if (P[i].l === l) { const [x, y] = pos(i);
      if (b[i]) { ball(ctx, x, y, RAD, b[i], l); if (i === TOP) text(ctx, '★', x, y + 6, 18, '#fff', 'center', 900); if (ui.last && (ui.last[1] === i)) ring(ctx, x, y, RAD * 0.55, 'rgba(255,255,255,.8)', 2); if (pendOpts.includes(i)) ring(ctx, x, y, RAD + 2 + Math.sin(t * 8) * 1.5, '#f2c14e', 3.5); if (ui.sel === i) ring(ctx, x, y, RAD + 3); else if (me && !ui.pend && b[i] === s.p && ms.some((q) => q[0] === i) && ui.sel == null) { ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, RAD * 0.75, 0, 7); ctx.stroke(); ctx.setLineDash([]); } }
      else if (canPlace(b, i) && me && !ui.pend) { const f = ui.sel != null ? ui.sel : -1, ok = ms.some((q) => q[0] === f && q[1] === i); if (ok) { ctx.fillStyle = l ? 'rgba(242,193,78,.55)' : 'rgba(123,104,200,.25)'; ctx.beginPath(); ctx.arc(x, y, l ? 10 : 8, 0, 7); ctx.fill(); } } }
    text(ctx, T('Ai đặt viên đỉnh ★ thắng · hết bi khi tới lượt là thua', 'Whoever places the top ★ wins · out of balls on your turn = loss'), W / 2, H - 14, 10.5, '#655e85', 'center', 700);
  }
});
