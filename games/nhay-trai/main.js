// Nhảy Trại – bàn 8×8, mỗi bên 10 quân trong trại góc. Đi 1 bước (8 hướng) hoặc nhảy liên tiếp qua bất kỳ quân nào. Ai lấp đầy trại đối diện trước là thắng.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, ring, board, pick2 } from './grid.js';
const N = 8, CS = 40, W = 360, OX = (W - N * CS) / 2, OY = 62, H = OY + N * CS + 44;
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// P1 trại dưới-trái (0,7) → đích trên-phải (7,0); P2 ngược lại
const dist = (i, p) => { const x = i % N, y = (i / N) | 0; return p === 1 ? 7 - x + y : x + 7 - y; };
const CAMP = { 1: [], 2: [] }; for (let i = 0; i < 64; i++) { if (dist(i, 2) <= 3) CAMP[1].push(i); if (dist(i, 1) <= 3) CAMP[2].push(i); } // CAMP[p] = trại xuất phát của p
let BGG = null;
const GOAL = { 1: CAMP[2], 2: CAMP[1] };
function targets(b, i) {
  const o = new Set(), x = i % N, y = (i / N) | 0;
  for (const [dx, dy] of D8) { const a = x + dx, c = y + dy; if (a >= 0 && c >= 0 && a < N && c < N && !b[c * N + a]) o.add(c * N + a); }
  const seen = new Set([i]), st = [i];
  while (st.length) { const k = st.pop(), kx = k % N, ky = (k / N) | 0; for (const [dx, dy] of D8) { const mx = kx + dx, my = ky + dy, tx = kx + 2 * dx, ty = ky + 2 * dy; if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue; const m = my * N + mx, t = ty * N + tx; if (b[m] && !b[t] && !seen.has(t)) { seen.add(t); o.add(t); st.push(t); } } }
  return [...o];
}
function moves(s) { if (s.w) return []; const o = []; const b = s.b.slice(); for (let i = 0; i < 64; i++) if (s.b[i] === s.p) { b[i] = 0; for (const t of targets(b, i)) if (t !== i) o.push([i, t]); b[i] = s.p; } return o; }
const sum = (b, p) => { let v = 0; for (let i = 0; i < 64; i++) if (b[i] === p) v += dist(i, p); return v; };
const filled = (b, p, n) => GOAL[p].every((c) => b[c]) && (n >= 60 ? GOAL[p].some((c) => b[c] === p) : GOAL[p].every((c) => b[c] === p));
function play(s, [a, c]) { const b = s.b.slice(); b[c] = b[a]; b[a] = 0; const n = s.n + 1; let w = filled(b, s.p, n) ? s.p : 0; if (!w && n >= 300) { const d1 = sum(b, 1), d2 = sum(b, 2); w = d1 < d2 ? 1 : d2 < d1 ? 2 : 3; } return { b, p: 3 - s.p, n, w }; }
const winner = (s) => s.w || 0;
function ev(b, me) { const f = (p) => { let v = 0, mx = 0; for (let i = 0; i < 64; i++) if (b[i] === p) { const d = dist(i, p); v += d; if (d > mx) mx = d; } return -v - Math.max(0, mx - 6) * 2 + GOAL[p].filter((c) => b[c] === p).length * 0.6; }; return f(me) - f(3 - me); }
function aiMove(s, lv, cb) {
  const me = s.p, ms = moves(s); let best = ms[0], bv = -1e9;
  for (const m of ms) { const n = play(s, m); if (n.w === me) return cb(m); let v;
    if (lv === 'hard') { v = 1e9; for (const r of moves(n)) { const k = play(n, r); const e = k.w === 3 - me ? -1e6 : ev(k.b, me); if (e < v) v = e; if (v <= bv) break; } if (v > -1e6) v += Math.random() * 0.3; }
    else v = ev(n.b, me) + Math.random() * 3;
    if (v > bv) { bv = v; best = m; } }
  cb(best);
}
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
boardGame({ loupe: CS, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove, judge: (s) => { const d1 = sum(s.b, 1), d2 = sum(s.b, 2); return d1 < d2 ? 1 : d2 < d1 ? 2 : 3; },
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím', 'Purple') : T('Hồng', 'Pink')) : p === 1 ? T('Bạn (Tím)', 'You (Purple)') : T('Máy (Hồng)', 'CPU (Pink)')),
  init: () => { const b = new Array(64).fill(0); CAMP[1].forEach((c) => (b[c] = 1)); CAMP[2].forEach((c) => (b[c] = 2)); return { b, p: 1, n: 0, w: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => T('Đã vào trại: ', 'In camp: ') + GOAL[1].filter((c) => s.b[c] === 1).length + '/10 – ' + GOAL[2].filter((c) => s.b[c] === 2).length + '/10',
  click(x, y, s, ui) { return pick2(cellAt(x, y, OX, OY, CS, N), s, ui, (c) => s.b[c] === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); const [u, v] = pos(m[0]); const far = Math.abs(x - u) > CS * 1.5 || Math.abs(y - v) > CS * 1.5; P.burst(x, y, by === 1 ? '#7b68c8' : '#e8536f', far ? 14 : 7, 100, 0); Hub.sound.tone(far ? 660 : by === 1 ? 520 : 400, 0.07, 'triangle', 0.08); if (by === 1 && Math.max(Math.abs(x - u), Math.abs(y - v)) >= CS * 5.5) ui.big = true; },
  onEnd(w, mode, s, ui) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.n <= 90) Hub.unlock('fast'); } },
  draw(ctx, s, ui, t) {
    if (!BGG) { BGG = ctx.createLinearGradient(0, 0, 0, H); BGG.addColorStop(0, '#fcf8f5'); BGG.addColorStop(1, '#f1ecfa'); } ctx.fillStyle = BGG; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Đi 1 ô hoặc nhảy liên tiếp qua quân · lấp đầy trại đối diện', 'Step 1 square or chain jumps · fill the opposite camp'), W / 2, 30, 11.5, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    for (const p of [1, 2]) { ctx.fillStyle = p === 1 ? 'rgba(123,104,200,.13)' : 'rgba(232,83,111,.12)'; for (const c of CAMP[p]) ctx.fillRect(OX + (c % N) * CS, OY + ((c / N) | 0) * CS, CS, CS); }
    for (const p of [1, 2]) for (const c of GOAL[p]) { const [x, y] = pos(c); ctx.fillStyle = p === 1 ? 'rgba(123,104,200,.13)' : 'rgba(232,83,111,.12)'; ctx.fillRect(x - CS / 2 + 1, y - CS / 2 + 1, CS - 2, CS - 2); }
    if (ui.last) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.3)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    const me = (ui.net ? s.p === ui.net : ui.mode === 'duo' || s.p === 1) && !s.w;
    for (let i = 0; i < 64; i++) if (s.b[i]) { const [x, y] = pos(i); piece(ctx, x, y, CS * 0.36, s.b[i]); if (GOAL[s.b[i]].includes(i)) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill(); } }
    if (me && ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.45); for (const m of moves(s)) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); ctx.fillStyle = 'rgba(123,104,200,.45)'; ctx.beginPath(); ctx.arc(a, b, 6 + Math.sin(t * 6) * 1, 0, 7); ctx.fill(); } }
    text(ctx, T('Chấm trắng = quân đã vào trại đích', 'White dot = piece already in its goal camp'), W / 2, H - 12, 10.5, '#655e85', 'center', 700);
  }
});
