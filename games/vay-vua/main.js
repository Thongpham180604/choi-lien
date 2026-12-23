// Vây Vua – cờ vây vua kiểu Bắc Âu trên bàn 9×9. Phe Tím: vua + 8 vệ binh, cần đưa vua chạy ra mép bàn. Phe Hồng: 16 quân tấn công đi trước, kẹp bắt quân và vây bắt vua.
import { boardGame, Hub, T, text } from './board.js';
import { cellAt, piece, ring, board, pick2 } from './grid.js';
let BG = null; // nền chuyển sắc dựng một lần
const N = 9, CS = 36, W = 360, OX = (W - N * CS) / 2, OY = 58, H = OY + N * CS + 46, TH = 40, K = 3;
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const side = (v) => (v === 2 ? 2 : v ? 1 : 0);
const edge = (i) => { const x = i % N, y = (i / N) | 0; return x === 0 || y === 0 || x === N - 1 || y === N - 1; };
function slides(b, i) { const o = [], x = i % N, y = (i / N) | 0, king = b[i] === K; for (const [dx, dy] of D4) { let cx = x + dx, cy = y + dy; while (cx >= 0 && cy >= 0 && cx < N && cy < N) { const j = cy * N + cx; if (b[j]) break; if (j === TH && !king) { cx += dx; cy += dy; continue; } o.push(j); cx += dx; cy += dy; } } return o.filter((j) => j !== TH || king); }
function moves(s) { if (s.w) return []; const o = []; for (let i = 0; i < 81; i++) if (side(s.b[i]) === s.p) for (const t of slides(s.b, i)) o.push([i, t]); return o; }
const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x);
function kingTaken(b) { const k = b.indexOf(K); if (k < 0) return true; const kx = k % N, ky = (k / N) | 0, near = k === TH || [TH - 1, TH + 1, TH - N, TH + N].includes(k);
  if (near) return D4.every(([dx, dy]) => { const j = at(kx + dx, ky + dy); return j >= 0 && (b[j] === 2 || j === TH); });
  return [[1, 0], [0, 1]].some(([dx, dy]) => { const a = at(kx + dx, ky + dy), c = at(kx - dx, ky - dy); const h = (j) => j >= 0 && (b[j] === 2 || (j === TH && !b[TH])); return h(a) && h(c); }); }
function play(s, [a, c]) {
  const b = s.b.slice(); b[c] = b[a]; b[a] = 0; const me = s.p, x = c % N, y = (c / N) | 0; let cap = 0;
  for (const [dx, dy] of D4) { const n1 = at(x + dx, y + dy), n2 = at(x + 2 * dx, y + 2 * dy); if (n1 < 0 || n2 < 0) continue; const v = b[n1]; if (!v || v === K || side(v) === me) continue; if (side(b[n2]) === me || (n2 === TH && !b[TH])) { b[n1] = 0; cap++; } }
  let w = 0; if (me === 1 && b[c] === K && edge(c)) w = 1; else if (me === 2 && kingTaken(b)) w = 2;
  const n = { b, p: 3 - me, n: s.n + 1, w, cap, kc: me === 1 ? s.kc : s.kc };
  if (!w && n.n >= 220) n.w = 3; if (!n.w && !moves(n).length) n.w = me;
  return n;
}
const winner = (s) => s.w || 0;
function kingPaths(b) { const k = b.indexOf(K); if (k < 0) return 0; const kx = k % N, ky = (k / N) | 0; let p = 0; for (const [dx, dy] of D4) { let cx = kx + dx, cy = ky + dy, ok = true; while (cx >= 0 && cy >= 0 && cx < N && cy < N) { if (b[cy * N + cx]) { ok = false; break; } cx += dx; cy += dy; } if (ok && (cx !== kx + dx || cy !== ky + dy)) p++; } return p; }
function ev(b) { // dương = có lợi cho phe Tím (vua)
  let d = 0, a = 0; for (let i = 0; i < 81; i++) { if (b[i] === 1) d++; else if (b[i] === 2) a++; }
  const k = b.indexOf(K); if (k < 0) return -1e5; const kx = k % N, ky = (k / N) | 0; let adj = 0; for (const [dx, dy] of D4) { const j = at(kx + dx, ky + dy); if (j >= 0 && b[j] === 2) adj++; }
  const kp = kingPaths(b), ed = Math.min(kx, ky, N - 1 - kx, N - 1 - ky);
  return d * 2.2 - a * 1.2 + kp * 5 + (kp >= 2 ? 40 : 0) - adj * 2.5 - ed * 0.8 + slides(b, k).length * 0.25;
}
function nega(s, d, al, be, end) { if (s.w) return s.w === 3 ? 0 : s.w === s.p ? 1e5 + d : -1e5 - d; if (d === 0) return ev(s.b) * (s.p === 1 ? 1 : -1); if (performance.now() > end) throw 0;
  const ms = moves(s); let best = -1e9; for (const m of ms) { const v = -nega(play(s, m), d - 1, -be, -al, end); if (v > best) best = v; if (v > al) al = v; if (al >= be) break; } return best; }
function aiMove(s, lv, cb) {
  const me = s.p, sg = me === 1 ? 1 : -1, ms = moves(s); let best = ms[0];
  if (lv !== 'hard') { let bv = -1e9; for (const m of ms) { const n = play(s, m); if (n.w === me) return cb(m); const v = n.w ? (n.w === 3 ? 0 : -1e6) : ev(n.b) * sg + Math.random() * 6; if (v > bv) { bv = v; best = m; } } return cb(best); }
  const end = performance.now() + 850; const sc = new Map(ms.map((m) => [m, 0]));
  for (let d = 1; d <= 4; d++) { try { let bv = -1e9, bm = best; const ord = ms.slice().sort((a, b) => sc.get(b) - sc.get(a)); for (const m of ord) { const v = -nega(play(s, m), d - 1, -1e9, -bv, end); sc.set(m, v); if (v > bv) { bv = v; bm = m; } } best = bm; if (bv > 9e4) break; } catch (e) { break; } }
  cb(best);
}
const pos = (i) => [OX + (i % N) * CS + CS / 2, OY + ((i / N) | 0) * CS + CS / 2];
// quân vừa đi trượt mượt từ ô cũ sang ô mới
const slide = (i, ui) => { const p = pos(i); if (!ui.last || ui.last[1] !== i || ui.t >= 0.22) return p; const q = pos(ui.last[0]), k = 1 - Math.pow(1 - ui.t / 0.22, 3); return [q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k]; };
boardGame({ loupe: CS, // [w27] ô nhỏ trên điện thoại → kính lúp khi chạm
  W, H, aiMove,
  names: (p, mode) => (mode === 'duo' ? (p === 1 ? T('Tím (phe Vua)', 'Purple (King)') : T('Hồng (vây bắt)', 'Pink (Hunters)')) : p === 1 ? T('Bạn (phe Vua)', 'You (King)') : T('Máy (vây bắt)', 'CPU (Hunters)')),
  init: () => { const b = new Array(81).fill(0); b[TH] = K; for (const [x, y] of [[4, 2], [4, 3], [4, 5], [4, 6], [2, 4], [3, 4], [5, 4], [6, 4]]) b[y * N + x] = 1;
    for (const [x, y] of [[3, 0], [4, 0], [5, 0], [4, 1], [3, 8], [4, 8], [5, 8], [4, 7], [0, 3], [0, 4], [0, 5], [1, 4], [8, 3], [8, 4], [8, 5], [7, 4]]) b[y * N + x] = 2; return { b, p: 2, n: 0, w: 0, cap: 0 }; },
  turn: (s) => s.p, moves, play, winner,
  extra: (s) => { let d = 0, a = 0; for (const v of s.b) { if (v === 1) d++; else if (v === 2) a++; } return '🛡️' + d + ' · ⚔️' + a; },
  click(x, y, s, ui) { return pick2(cellAt(x, y, OX, OY, CS, N), s, ui, (c) => side(s.b[c]) === s.p, moves(s)); },
  hoverAt: (x, y) => cellAt(x, y, OX, OY, CS, N),
  onMove(m, a, b, ui, P, by) { const [x, y] = pos(m[1]); P.burst(x, y, by === 1 ? '#7b68c8' : '#e8536f', b.cap ? 18 : 6, b.cap ? 150 : 90, 0); Hub.sound.tone(b.cap ? 300 : by === 1 ? 520 : 400, b.cap ? 0.14 : 0.06, b.cap ? 'square' : 'triangle', 0.08); },
  onEnd(w, mode, s) { if (mode === 'duo') return Hub.unlock('duo'); if (w === 1) { Hub.unlock(mode === 'hard' ? 'hard' : 'win'); if (s.b.filter((v) => v === 1).length >= 6) Hub.unlock('guard'); } },
  draw(ctx, s, ui, t) {
    if (!BG) { BG = ctx.createLinearGradient(0, 0, 0, H); BG.addColorStop(0, '#fdfaf7'); BG.addColorStop(1, '#f1ebfa'); } ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    text(ctx, T('Đưa 👑 ra mép bàn · kẹp 2 bên để bắt quân', 'Get the 👑 to any edge · sandwich pieces to capture'), W / 2, 30, 12, '#655e85', 'center', 800);
    board(ctx, OX, OY, CS, N, N);
    ctx.fillStyle = 'rgba(242,193,78,.18)'; ctx.fillRect(OX, OY, N * CS, CS / 6); ctx.fillRect(OX, OY + N * CS - CS / 6, N * CS, CS / 6); ctx.fillRect(OX, OY, CS / 6, N * CS); ctx.fillRect(OX + N * CS - CS / 6, OY, CS / 6, N * CS);
    { const [x, y] = pos(TH); ctx.strokeStyle = '#c9a646'; ctx.lineWidth = 2; ctx.strokeRect(x - CS / 2 + 4, y - CS / 2 + 4, CS - 8, CS - 8); if (s.b[TH] !== K) text(ctx, '♛', x, y + 6, 16, 'rgba(201,166,70,.5)', 'center', 900); }
    if (ui.last) for (const c of ui.last) { const [x, y] = pos(c); ctx.fillStyle = 'rgba(242,193,78,.3)'; ctx.fillRect(x - CS / 2, y - CS / 2, CS, CS); }
    const kp = s.b.indexOf(K);
    for (let i = 0; i < 81; i++) if (s.b[i]) { const [x, y] = slide(i, ui); if (s.b[i] === K) { ctx.fillStyle = 'rgba(242,193,78,' + (0.35 + Math.sin(t * 4) * 0.12) + ')'; ctx.beginPath(); ctx.arc(x, y, CS * 0.5, 0, 7); ctx.fill(); piece(ctx, x, y, CS * 0.4, 1); text(ctx, '👑', x, y + 5, 15, '#fff', 'center', 900); } else piece(ctx, x, y, CS * 0.34, s.b[i]); }
    if (kp >= 0 && kingPaths(s.b) && !s.w) { const kx = kp % N, ky = (kp / N) | 0; ctx.strokeStyle = 'rgba(242,193,78,.6)'; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); for (const [dx, dy] of D4) { let cx = kx + dx, cy = ky + dy, ok = true; while (cx >= 0 && cy >= 0 && cx < N && cy < N) { if (s.b[cy * N + cx]) { ok = false; break; } cx += dx; cy += dy; } if (ok && (cx !== kx + dx || cy !== ky + dy)) { const [a, b] = pos(kp); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + dx * CS * Math.max(Math.abs(cx - kx), Math.abs(cy - ky) ) - dx * CS / 2, b + dy * CS * Math.max(Math.abs(cx - kx), Math.abs(cy - ky)) - dy * CS / 2); ctx.stroke(); } } ctx.setLineDash([]); }
    if (ui.sel != null) { const [x, y] = pos(ui.sel); ring(ctx, x, y, CS * 0.46); for (const m of moves(s)) if (m[0] === ui.sel) { const [a, b] = pos(m[1]); ctx.fillStyle = edge(m[1]) && s.b[ui.sel] === K ? 'rgba(242,193,78,.9)' : 'rgba(123,104,200,.45)'; ctx.beginPath(); ctx.arc(a, b, 5.5, 0, 7); ctx.fill(); } }
    text(ctx, T('Vua ở/gần ngai ♛ phải bị vây 4 phía; ra xa chỉ cần kẹp 2 bên', 'King on/next to the throne ♛ needs 4 hunters; elsewhere 2 sides'), W / 2, H - 14, 10.5, '#655e85', 'center', 700);
  }
});
