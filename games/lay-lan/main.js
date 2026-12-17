// Lây Lan – nhân bản sang ô kề bên hoặc nhảy xa 2 ô; quân đáp xuống sẽ biến mọi quân đối thủ xung quanh thành của mình.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, dot, ring, board } from './grid.js';
const N = 7, CS = 46, W = 360, OX = (W - N * CS) / 2, OY = 44, H = OY + N * CS + 20;
const NB1 = [], NB2 = [];
for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0, a = [], b = []; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const u = x + dx, v = y + dy; if ((!dx && !dy) || u < 0 || v < 0 || u >= N || v >= N) continue; (Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? a : b).push(v * N + u); } NB1.push(a); NB2.push(b); }
const BLOCK = new Set([2 * N + 3, 4 * N + 3]); // hai ô đá ở giữa cho thêm chiến thuật
function moves(s) { const o = []; for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) { for (const j of NB1[i]) if (!s.b[j]) o.push([i, j]); for (const j of NB2[i]) if (!s.b[j]) o.push([i, j]); } return o; }
function aiMoves(s) { const o = [], seen = new Set(); for (let i = 0; i < N * N; i++) if (s.b[i] === s.p) { for (const j of NB1[i]) if (!s.b[j] && !seen.has(j)) { seen.add(j); o.push([i, j]); } for (const j of NB2[i]) if (!s.b[j]) o.push([i, j]); } return o; }
function play(s, [a, c]) { const b = s.b.slice(), jump = !NB1[a].includes(c); b[c] = s.p; if (jump) b[a] = 0; let f = 0; for (const j of NB1[c]) if (b[j] === 3 - s.p) { b[j] = s.p; f++; } return { b, p: 3 - s.p, n: s.n + 1, flip: f }; }
const cnt = (b, p) => { let k = 0; for (const v of b) if (v === p) k++; return k; };
function final(s) { const a = cnt(s.b, 1), b = cnt(s.b, 2); if (!a) return [0, b]; if (!b) return [a, 0]; const e = cnt(s.b, 0); if (!e || !moves(s).length) { return s.p === 1 ? [a, b + e] : [a + e, b]; } return null; }
function winner(s) { const f = final(s); if (!f) return s.n >= 400 ? 3 : 0; return f[0] > f[1] ? 1 : f[1] > f[0] ? 2 : 3; }
function aiMove(s, lv, cb) {
  const me = s.p, ev = (t) => { const f = final(t); if (f) return (f[me - 1] - f[2 - me]) * 100; return cnt(t.b, me) - cnt(t.b, 3 - me); };
  const ms = aiMoves(s); let best = ms[0], bv = -1e9;
  for (const m of ms) { const n = play(s, m); let v;
    if (lv === 'hard') { if (final(n)) v = ev(n); else { v = 1e9; for (const r of aiMoves(n)) { const e = ev(play(n, r)); if (e < v) v = e; if (v < bv) break; } } }
    else v = ev(n) + Math.random() * 3 - (NB1[m[0]].includes(m[1]) ? 0 : 0.8);
    if (v > bv) { bv = v; best = m; } }
  cb(best);
}
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init() { const b = new Array(N * N).fill(0); b[(N - 1) * N] = 1; b[N - 1] = 1; b[0] = 2; b[N * N - 1] = 2; for (const k of BLOCK) b[k] = 9; return { b, p: 1, n: 0, flip: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  score: (s) => final(s) || [cnt(s.b, 1), cnt(s.b, 2)],
  extra: (s) => cnt(s.b, 1) + ' – ' + cnt(s.b, 2),
  click(x, y, s, ui) { const c = cellAt(x, y, OX, OY, CS, N); if (c == null) { ui.sel = null; return null; }
    if (s.b[c] === s.p) { ui.sel = ui.sel === c ? null : c; return null; }
    if (ui.sel == null || s.b[c]) { ui.sel = null; return null; }
    if (NB1[ui.sel].includes(c) || NB2[ui.sel].includes(c)) return [ui.sel, c];
    // chạm ô kề bên một quân bất kỳ cũng nhân bản được
    ui.sel = null; return null; },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { ui.flash = NB1[m[1]].filter((j) => a.b[j] === 3 - by); for (const j of ui.flash) { const [x, y] = pos(j); P.burst(x, y, by === 1 ? '#7b68c8' : '#e8536f', 6, 80, 0); } Hub.sound.tone(380 + b.flip * 60, 0.07, 'triangle', 0.1); if (by === 1 && b.flip >= 5 && ui.mode !== 'duo') Hub.unlock('wave'); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (!cnt(s.b, 2)) Hub.unlock('wipe'); } },
  draw(ctx, s, ui, t) {
    ctx.fillStyle = '#fcf8f5'; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Chọn quân → ô sáng: nhân bản · ô mờ: nhảy xa', 'Pick a piece → bright: clone · faint: jump'), W / 2, 26, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    if (ui.last) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.25)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    for (let i = 0; i < N * N; i++) { const [x, y] = pos(i); const v = s.b[i];
      if (v === 9) { ctx.fillStyle = '#a79fc0'; ctx.beginPath(); ctx.roundRect(x - CS / 2 + 4, y - CS / 2 + 4, CS - 8, CS - 8, 9); ctx.fill(); ctx.fillStyle = '#8d84aa'; ctx.beginPath(); ctx.arc(x - 6, y - 4, 5, 0, 7); ctx.arc(x + 7, y + 5, 4, 0, 7); ctx.fill(); }
      else if (v) { const fl = ui.flash && ui.flash.includes(i) && ui.t < 0.35 ? 1 - ui.t / 0.35 : 0; piece(ctx, x, y, CS * 0.36 * (1 + fl * 0.2), v); } }
    if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.42); for (const j of NB1[ui.sel]) if (!s.b[j]) { const [a, b] = pos(j); dot(ctx, a, b, 9, s.p === 1 ? '#7b68c8' : '#e8536f'); } for (const j of NB2[ui.sel]) if (!s.b[j]) { const [a, b] = pos(j); ctx.strokeStyle = s.p === 1 ? '#a99be0' : '#f6a6c5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a, b, 7, 0, 7); ctx.stroke(); } }
  }
});
