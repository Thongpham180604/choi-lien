// Hạt Nhân – bàn 5×5, mỗi bên 5 quân + 1 hạt nhân chung ở giữa. Mỗi lượt: trượt hạt nhân rồi trượt một quân của mình (đi như hậu, trượt tới khi gặp cản). Ai đưa hạt nhân về hàng nhà mình là thắng (dù ai đẩy).
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, ring, board } from './grid.js';
const N = 5, CS = 64, W = 360, OX = (W - N * CS) / 2, OY = 66, H = OY + N * CS + 56, NU = 3;
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function slides(b, i) { const o = [], x = i % N, y = (i / N) | 0; for (const [dx, dy] of D8) { let cx = x, cy = y; while (cx + dx >= 0 && cx + dx < N && cy + dy >= 0 && cy + dy < N && !b[(cy + dy) * N + cx + dx]) { cx += dx; cy += dy; } if (cx !== x || cy !== y) o.push(cy * N + cx); } return o; }
const homeOf = (c) => (c >= 20 ? 1 : c < 5 ? 2 : 0); // P1 nhà ở hàng dưới, P2 hàng trên
function moves(s) {
  if (s.w) return []; const o = []; const nus = s.n === 0 ? [s.nu] : slides(s.b, s.nu);
  for (const nd of nus) {
    const b = s.b.slice(); if (nd !== s.nu) { b[s.nu] = 0; b[nd] = NU; }
    if (nd !== s.nu && homeOf(nd)) { o.push([nd, -1, -1]); continue; }
    let any = false; for (let i = 0; i < 25; i++) if (b[i] === s.p) for (const t of slides(b, i)) { o.push([nd, i, t]); any = true; }
    if (!any) o.push([nd, -1, -1]);
  }
  return o;
}
function play(s, [nd, a, c]) {
  const b = s.b.slice(); let nu = s.nu; if (nd !== nu) { b[nu] = 0; b[nd] = NU; nu = nd; }
  if (a >= 0) { b[c] = b[a]; b[a] = 0; }
  const h = homeOf(nu); const n = { b, nu, p: 3 - s.p, n: s.n + 1, w: h, trail: s.nu };
  if (!h && n.n >= 160) n.w = 3;
  if (!n.w && !slides(b, nu).length) n.w = s.p; // đối thủ không đẩy được hạt nhân → thua
  return n;
}
const winner = (s) => s.w || 0;
function rolloutMove(s) { const ms = moves(s); if (!ms.length) return null; const good = ms.filter((m) => m[1] < 0 && homeOf(m[0]) === s.p); if (good.length) return good[0]; const safe = ms.filter((m) => { const n = play(s, m); if (n.w) return n.w === s.p; return !slides(n.b, n.nu).some((d) => homeOf(d) === 3 - s.p); }); const pool = safe.length ? safe : ms; return pool[(Math.random() * pool.length) | 0]; }
function judge(s) { const y = (s.nu / N) | 0; return y > 2 ? 1 : y < 2 ? 2 : 3; }
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({
  W, H, ai: { easy: [300, 500], hard: [1600, 9000] }, maxDepth: 60, rolloutMove, judge,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím (nhà dưới)', 'Purple (bottom)') : T('Hồng (nhà trên)', 'Pink (top)')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init: () => { const b = new Array(25).fill(0); for (let x = 0; x < 5; x++) { b[20 + x] = 1; b[x] = 2; } b[12] = NU; return { b, nu: 12, p: 1, n: 0, w: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => (s.n === 0 ? T('nước đầu chỉ đi quân', 'first move: piece only') : ''),
  click(x, y, s, ui) {
    const c = cellAt(x, y, OX, OY, CS, N); if (c == null) { ui.sel = null; ui.nd = null; return null; }
    const ms = moves(s); if (ui.ndN !== s.n) ui.nd = null; ui.ndN = s.n;
    if (ui.nd == null) { if (s.n === 0) ui.nd = s.nu; else { const m = ms.find((q) => q[0] === c); if (!m) { ui.sel = null; return null; } if (m[1] < 0) return m; ui.nd = c; ui.sel = null; return null; } }
    if (c === ui.nd && s.n > 0) { ui.nd = null; ui.sel = null; return null; }
    if (s.b[c] === s.p && c !== ui.nd) { ui.sel = ui.sel === c ? null : c; return null; }
    if (ui.sel == null) return null;
    const m = ms.find((q) => q[0] === ui.nd && q[1] === ui.sel && q[2] === c); if (!m) { ui.sel = null; return null; } ui.nd = null; return m;
  },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { ui.nd = null; ui.last = m; const [x, y] = pos(b.nu); if (m[0] !== a.nu) P.burst(x, y, '#3fb47a', 10, 110, 0); if (m[1] >= 0) { const [u, v] = pos(m[2]); P.burst(u, v, by === 1 ? '#7b68c8' : '#e8536f', 8, 90, 0); } Hub.sound.tone(by === 1 ? 520 : 400, 0.07, 'triangle', 0.08); if (b.w && b.w < 3) Hub.sound.tone(880, 0.2, 'sine', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 14) Hub.unlock('fast'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H); if (ui.ndN !== s.n) ui.nd = null;
    const me = (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1) && !s.w, step = ui.nd == null && s.n > 0 ? 1 : 2;
    text(ctx, me ? (step === 1 ? T('Bước 1: trượt hạt nhân 🟢', 'Step 1: slide the neutron 🟢') : T('Bước 2: trượt một quân của bạn', 'Step 2: slide one of your pieces')) : T('Đưa hạt nhân về hàng nhà mình để thắng', 'Bring the neutron to your home row'), W / 2, 30, 13, '#352d5c', 'center', 900);
    ctx.fillStyle = 'rgba(232,83,111,.13)'; ctx.fillRect(OX, OY - 14, N * CS, 10); ctx.fillStyle = 'rgba(123,104,200,.18)'; ctx.fillRect(OX, OY + N * CS + 4, N * CS, 10);
    text(ctx, T('Nhà Hồng', 'Pink home'), W / 2, OY - 20, 10.5, '#e8536f', 'center', 800); text(ctx, T('Nhà Tím', 'Purple home'), W / 2, OY + N * CS + 30, 10.5, '#7b68c8', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    const ms = me ? moves(s) : [];
    const lm = ui.last; if (lm && lm.length === 3) for (const c of [lm[0], lm[2]]) if (c >= 0) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    const b = s.b.slice(); let nu = s.nu; if (ui.nd != null && ui.nd !== s.nu) { b[s.nu] = 0; b[ui.nd] = NU; nu = ui.nd; }
    for (let i = 0; i < 25; i++) if (b[i]) { const [x, y] = pos(i); if (b[i] === NU) { const g = 0.5 + Math.sin(t * 5) * 0.15; ctx.fillStyle = 'rgba(63,180,122,' + g * 0.5 + ')'; ctx.beginPath(); ctx.arc(x, y, CS * 0.42, 0, 7); ctx.fill(); ctx.fillStyle = '#3fb47a'; ctx.beginPath(); ctx.arc(x, y, CS * 0.3, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(x - 6, y - 6, 6, 0, 7); ctx.fill(); text(ctx, '⚛', x, y + 6, 17, '#fff', 'center', 900); } else piece(ctx, x, y, CS * 0.32, b[i]); }
    if (ui.nd != null && ui.nd !== s.nu) { const [x, y] = pos(s.nu); ctx.strokeStyle = 'rgba(63,180,122,.5)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, CS * 0.3, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    if (me && step === 1) { const ds = new Set(ms.map((m) => m[0])); for (const d of ds) { const [x, y] = pos(d); const h = homeOf(d); ctx.fillStyle = h === s.p ? 'rgba(242,193,78,.8)' : h ? 'rgba(232,83,111,.35)' : 'rgba(63,180,122,.45)'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); } }
    if (me && step === 2) { const [nx, ny] = pos(nu); ring(ctx, nx, ny, CS * 0.42, '#3fb47a', 2); if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.42); for (const m of ms) if (m[0] === (ui.nd ?? s.nu) && m[1] === ui.sel) { const [a, c] = pos(m[2]); ctx.fillStyle = 'rgba(123,104,200,.4)'; ctx.beginPath(); ctx.arc(a, c, 9, 0, 7); ctx.fill(); } } }
    text(ctx, s.n > 0 && me && step === 2 ? T('Chạm lại hạt nhân để chọn lại', 'Tap the neutron again to undo the slide') : '', W / 2, H - 8, 10.5, '#655e85', 'center', 700);
  }
});
