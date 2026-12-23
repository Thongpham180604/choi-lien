// Xoay Góc – đặt một viên bi rồi xoay một trong bốn góc bàn 90°. Ai có 5 viên thẳng hàng trước thắng.
import { boardGame, Hub, T, text } from './board.js';
import { piece, ring } from './grid.js';
let BG = null; // nền chuyển sắc dựng một lần
const N = 6, CS = 44, W = 360, BW = N * CS, OX = (W - BW) / 2, OY = 76, H = OY + BW + 56;
const LINES = []; { const add = (c) => LINES.push(c);
  for (let y = 0; y < N; y++) for (let s = 0; s < 2; s++) add([0, 1, 2, 3, 4].map((k) => y * N + s + k));
  for (let x = 0; x < N; x++) for (let s = 0; s < 2; s++) add([0, 1, 2, 3, 4].map((k) => (s + k) * N + x));
  for (const [x0, y0] of [[0, 0], [1, 1], [1, 0], [0, 1]]) add([0, 1, 2, 3, 4].map((k) => (y0 + k) * N + x0 + k));
  for (const [x0, y0] of [[5, 0], [4, 1], [4, 0], [5, 1]]) add([0, 1, 2, 3, 4].map((k) => (y0 + k) * N + x0 - k)); }
function rot(b, q, d) { const ox = (q % 2) * 3, oy = (q >> 1) * 3, n = b.slice(); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const src = d > 0 ? (2 - c) * 1 : c, sr = d > 0 ? 2 - c : c, sc = d > 0 ? r : 2 - r; n[(oy + r) * N + ox + c] = b[(oy + sr) * N + ox + sc]; void src; } return n; }
function fives(b) { let a = 0, c = 0; for (const L of LINES) { const v = b[L[0]]; if (v && L.every((i) => b[i] === v)) { if (v === 1) a = 1; else c = 1; } } return [a, c]; }
function moves(s) { const o = []; for (let i = 0; i < N * N; i++) if (!s.b[i]) for (let q = 0; q < 4; q++) { o.push([i, q, 1]); o.push([i, q, -1]); } return o; }
function play(s, [i, q, d]) { const b = s.b.slice(); b[i] = s.p; return { b: rot(b, q, d), p: 3 - s.p, n: s.n + 1 }; }
function winner(s) { const [a, c] = fives(s.b); if (a && c) return 3; if (a) return 1; if (c) return 2; return s.n >= N * N ? 3 : 0; }
function evalB(b, me) { let v = 0; for (const L of LINES) { let m = 0, o = 0; for (const i of L) { if (b[i] === me) m++; else if (b[i]) o++; } if (!o && m) v += [0, 1, 4, 16, 64, 1000][m]; if (!m && o) v -= [0, 1, 4, 18, 90, 1000][o]; } return v; }
function aiMove(s, lv, cb) {
  const me = s.p, ms = moves(s), sc = [];
  for (const m of ms) { const n = play(s, m), w = winner(n); if (w === me) return cb(m); sc.push([w === 3 ? -50 : w ? -1e6 : evalB(n.b, me) + Math.random() * (lv === 'hard' ? 2 : 30), m, n]); }
  sc.sort((a, b) => b[0] - a[0]);
  if (lv === 'hard') { for (const [v, m, n] of sc.slice(0, 40)) { let lose = false; for (const r of moves(n)) { const k = play(n, r); if (winner(k) === 3 - me) { lose = true; break; } } if (!lose) return cb(m); } }
  cb(sc[0][1]);
}
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
// 8 nút xoay: mỗi góc 2 nút (↻ theo kim đồng hồ, ↺ ngược)
const BTN = []; for (let q = 0; q < 4; q++) { const L = q % 2 === 0, Tp = q < 2, cx = L ? OX : OX + BW, cy = Tp ? OY : OY + BW;
  BTN.push({ q, d: L === Tp ? 1 : -1, x: cx + (L ? 1 : -1) * CS * 1.1, y: cy + (Tp ? -1 : 1) * 22 }); BTN.push({ q, d: L === Tp ? -1 : 1, x: cx + (L ? -1 : 1) * 22, y: cy + (Tp ? 1 : -1) * CS * 1.1 }); }
function arrow(ctx, x, y, d, c, hi) { ctx.fillStyle = hi ? c : '#fff'; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = hi ? '#fff' : c; ctx.lineWidth = 3; ctx.beginPath(); const a0 = d > 0 ? -2.4 : -0.7, a1 = d > 0 ? 0.9 : -3.9; ctx.arc(x, y, 8, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
  const ea = d > 0 ? a1 : a1, ex = x + Math.cos(ea) * 8, ey = y + Math.sin(ea) * 8, tx = -Math.sin(ea) * d, ty = Math.cos(ea) * d; ctx.fillStyle = hi ? '#fff' : c; ctx.beginPath(); ctx.moveTo(ex + tx * 5, ey + ty * 5); ctx.lineTo(ex - ty * 4 - tx * 2, ey + tx * 4 - ty * 2); ctx.lineTo(ex + ty * 4 - tx * 2, ey - tx * 4 - ty * 2); ctx.fill(); }
boardGame({ loupe: 36, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { return { b: new Array(N * N).fill(0), p: 1, n: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  click(x, y, s, ui) {
    if (ui.sel != null) for (const b of BTN) if (Math.hypot(x - b.x, y - b.y) < 22) return [ui.sel, b.q, b.d];
    const c = Math.floor((x - OX) / CS), r = Math.floor((y - OY) / CS);
    if (c >= 0 && r >= 0 && c < N && r < N && !s.b[r * N + c]) { ui.sel = r * N + c; Hub.sound.tone(600, 0.03, 'sine', 0.06); return null; }
    return null; },
  hoverAt(x, y) { for (const b of BTN) if (Math.hypot(x - b.x, y - b.y) < 22) return b; return null; },
  onMove(m, a, b, ui) { ui.rq = m[1]; ui.rd = m[2]; Hub.sound.tone(470, 0.12, 'triangle', 0.1); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 13) Hub.unlock('fast'); } },
  draw(ctx, s, ui, t) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#fdfaf7'); BG.addColorStop(1, '#f1ebfa'); } ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    const human = ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1;
    text(ctx, ui.sel != null && human ? T('Giờ chọn một nút để xoay góc bàn', 'Now pick an arrow to rotate a quarter') : T('Đặt bi rồi xoay một góc · 5 bi thẳng hàng thắng', 'Place, then twist a quarter · 5 in a row wins'), W / 2, 24, 12, ui.sel != null ? '#6c58bf' : '#655e85', 'center', 800);
    for (let q = 0; q < 4; q++) { const ox = OX + (q % 2) * CS * 3, oy = OY + (q >> 1) * CS * 3; ctx.save(); const anim = ui.last && ui.rq === q && ui.t < 0.35 ? (1 - ui.t / 0.35) * -ui.rd * Math.PI / 2 : 0;
      ctx.translate(ox + CS * 1.5, oy + CS * 1.5); ctx.rotate(anim); ctx.fillStyle = q % 3 === 0 ? '#ece6ff' : '#e3d9f8'; ctx.beginPath(); ctx.roundRect(-CS * 1.5 + 3, -CS * 1.5 + 3, CS * 3 - 6, CS * 3 - 6, 14); ctx.fill();
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const i = ((q >> 1) * 3 + r) * N + (q % 2) * 3 + c, x = (c - 1) * CS, y = (r - 1) * CS; ctx.fillStyle = 'rgba(108,88,191,.14)'; ctx.beginPath(); ctx.arc(x, y, CS * 0.34, 0, 7); ctx.fill(); if (s.b[i]) piece(ctx, x, y, CS * 0.34, s.b[i]); else if (ui.sel === i && human) piece(ctx, x, y, CS * 0.34, s.p, true); }
      ctx.restore(); }
    if (ui.sel != null && human) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.42); }
    if (human) for (const b of BTN) arrow(ctx, b.x, b.y, b.d, s.p === 1 ? '#7b68c8' : '#e8536f', ui.hover === b && ui.sel != null);
    const w = winner(s); if (w && w !== 3) for (const L of LINES) if (L.every((i) => s.b[i] === w)) { const [a, b] = pos(L[0]), [c, d] = pos(L[4]); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  }
});
